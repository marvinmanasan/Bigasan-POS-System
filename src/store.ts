import { createId } from "./id";
import { checkBackup, type Backup } from "./backup";
import { merge, remember, type Change } from "./merge";
import {
  createShopCloud,
  SignedOut,
  type ShopCloud,
  type LockedCopy,
  type ShopCopy,
  type SyncReply,
} from "./shopCloud";
import { openCopy } from "./sealedCloud";
import { openedVault } from "./session";
import type { Sealed } from "./seal";
import type { Vault } from "./vault";
import { isDemo } from "./mode";
import { checkpoint, changesSince, type Checkpoint } from "./changes";
import Dexie, { type Table } from "dexie";
import {
  apply,
  emptyShop,
  openShop,
  seed,
  type Action,
  type Rice,
  type Shop,
  type State,
} from "./ledger";

export type DemoSnapshot = {
  key: "demo";
  deviceId: string;
  revision: number;
  replacedAt?: number;
  state: State;
};

/** Which records this browser holds. Small, so every save can rewrite it. */
type Head = {
  key: "head";
  deviceId: string;
  revision: number;
  replacedAt?: number;
  /** Set while this device shares a shop. `seq` is the last change it has. */
  shared?: { email: string; seq: number };
};
/** One change since the full copy. `seq` is set once it is saved online. */
type Row = Change & { n?: number; seq?: number };

/** The records in memory: the full copy with every later change applied. */
type Current = DemoSnapshot & {
  shared?: Head["shared"];
  /** The records without the changes that are not online yet. */
  base: State;
  pending: Row[];
  /** Changes stored next to the full copy. */
  logged: number;
};

type View = {
  state: State | null;
  status: string;
  error?: string;
  /** The account, while this device shares a shop. */
  email?: string;
};
type Upload = (snapshot: DemoSnapshot) => Promise<number>;
const cloudBusyStatus = "Saved here · Cloud busy";
const signedOutStatus = "Saved here · Sign in again";
/** Changes kept beside the full copy before it is written again. */
const logLimit = 200;
/** Changes a new device may have to replay before the online copy is renewed. */
const copyEvery = 500;

class CloudBusyError extends Error {
  constructor(readonly retryAt: number) {
    super("Cloud is busy. Wait a moment and try again.");
  }
}
type Refuse = <T>(check: () => T) => T;
type StoreOptions = {
  databaseName: string;
  online: () => boolean;
  upload?: Upload;
  shop?: ShopCloud;
  /** Encrypts everything that is written to the disk. */
  vault?: Pick<Vault, "seal" | "open">;
  /** The records of a new device, and after erasing or leaving a shop. */
  fresh?: () => State;
};

/** Rows as stored. With a vault, `box` holds the content and only the keys
 * that the database needs stay readable. */
type Stored<T, K extends keyof T> = T | (Pick<T, K> & { box: Sealed });
type StoredRow = Stored<Row, "id" | "n" | "seq">;

class DemoDatabase extends Dexie {
  declare snapshots: Table<Stored<DemoSnapshot, "key">, "demo">;
  declare heads: Table<Stored<Head, "key">, "head">;
  declare log: Table<StoredRow, number>;

  constructor(name: string, durable: boolean) {
    // In the installed app a sale is on the disk before the receipt shows, so a
    // power cut cannot lose it.
    super(name, durable ? { chromeTransactionDurability: "strict" } : {});
    this.version(1).stores({ snapshots: "key" });
    this.version(2).stores({
      snapshots: "key",
      heads: "key",
      log: "++n, &id, seq",
    });
  }
}

const tabChanged = () =>
  new Error(
    "Records changed in another tab. Reload and review them before saving.",
  );

/** Applies a saved change again, exactly as when it was made. */
function replay(state: State, row: Row, shared: boolean) {
  if (shared) return merge(state, row);
  try {
    return apply(state, row.action, row);
  } catch {
    // A newer version of the app may have stricter rules.
    return merge(state, row);
  }
}

export function createPosStore({
  databaseName,
  online,
  upload,
  shop,
  vault,
  fresh = seed,
}: StoreOptions) {
  const db = new DemoDatabase(databaseName, !!vault);
  const lock = <T extends { key: string }>(row: T) =>
    vault ? { key: row.key, box: vault.seal(row.key, row) } : row;
  const unlock = <T extends { key: string }>(
    row: T | { key: string; box: Sealed } | undefined,
  ): T | undefined => {
    if (!row) return undefined;
    // With a vault, a readable row was put there by something else.
    if ("box" in row !== !!vault) throw new Error("These records are locked.");
    if (!vault || !("box" in row)) return row as T;
    return vault.open<T>(row.key, row.box);
  };
  const getCopy = async () =>
    unlock<DemoSnapshot>(await db.snapshots.get("demo"));
  const getHead = async () => unlock<Head>(await db.heads.get("head"));
  const putHead = (head: Head) =>
    db.heads.put(lock(head) as Stored<Head, "key">);
  /** `n` and `seq` say where a change belongs, so they stay readable. */
  const lockRow = (row: Row): StoredRow => {
    if (!vault) return row;
    const { n, seq, id, at, action } = row;
    return {
      id,
      ...(n === undefined ? {} : { n }),
      ...(seq === undefined ? {} : { seq }),
      box: vault.seal("change " + id, { at, action }),
    };
  };
  const unlockRow = (row: StoredRow): Row => {
    if ("box" in row !== !!vault) throw new Error("These records are locked.");
    if (!vault || !("box" in row)) return row as Row;
    const { box, ...keys } = row;
    return {
      ...keys,
      ...vault.open<Pick<Row, "at" | "action">>("change " + row.id, box),
    };
  };
  const listeners = new Set<() => void>();
  let view: View = { state: null, status: "Opening…" };
  let current: Current | undefined;
  let opening: Promise<void> | undefined;
  let uploading: Promise<void> | undefined;
  let writing = false;
  let acknowledged = 0;
  let retryAt = 0;
  let protectedView = false;
  let stale = false;
  let turn: Promise<unknown> = Promise.resolve();
  const channel =
    typeof window !== "undefined" && typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel(databaseName)
      : null;
  if (channel) channel.onmessage = () => void refresh();

  /** Sales and incoming changes take turns, so neither sees half a change. */
  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = turn.then(work, work);
    turn = next.catch(() => {});
    return next;
  }
  const stores = [db.snapshots, db.heads, db.log];

  /** Reads everything. Call it inside a transaction. */
  async function load(): Promise<Current | undefined> {
    const copy = await getCopy();
    if (!copy) return undefined;
    const head = await getHead();
    const rows = (await db.log.toArray()).map(unlockRow);
    const { shared, ...rest } = head ?? firstHead(copy);
    const pending = rows.filter((row) => row.seq === undefined);
    const base = rows
      .filter((row) => row.seq !== undefined)
      .sort((a, b) => a.seq! - b.seq!)
      .reduce((state, row) => replay(state, row, !!shared), copy.state);
    return {
      ...rest,
      key: "demo",
      shared,
      base,
      pending,
      logged: rows.length,
      state: pending.reduce((state, row) => replay(state, row, !!shared), base),
    };
  }
  const firstHead = (copy: DemoSnapshot): Head => ({
    key: "head",
    deviceId: copy.deviceId,
    revision: copy.revision,
    ...(copy.replacedAt ? { replacedAt: copy.replacedAt } : {}),
  });
  const headOf = (next: Omit<Current, "state">): Head => ({
    key: "head",
    deviceId: next.deviceId,
    revision: next.revision,
    ...(next.replacedAt ? { replacedAt: next.replacedAt } : {}),
    ...(next.shared ? { shared: next.shared } : {}),
  });
  /** Writes one full copy and forgets the separate changes. */
  async function writeCopy(
    next: Omit<Current, "base" | "pending" | "logged">,
  ): Promise<Current> {
    const { key, deviceId, revision, replacedAt, state } = next;
    const copy: DemoSnapshot = {
      key,
      deviceId,
      revision,
      ...(replacedAt ? { replacedAt } : {}),
      state,
    };
    await db.snapshots.put(lock(copy) as Stored<DemoSnapshot, "key">);
    await db.log.clear();
    const whole = { ...next, base: state, pending: [], logged: 0 };
    await putHead(headOf(whole));
    return whole;
  }
  /** Checks that the saved records are still the ones in memory. */
  async function unchanged() {
    const keys = await db.snapshots.where("key").equals("demo").primaryKeys();
    if (!keys.length) throw new Error("Missing local records.");
    const head = await getHead();
    return (
      head?.deviceId === current?.deviceId &&
      head?.revision === current?.revision
    );
  }

  async function refresh() {
    if (writing || !current) return;
    try {
      await inTurn(async () => {
        const head = await getHead();
        if (!head || !current || head.revision <= current.revision) return;
        // A shared shop changes all day, so a draft must not block it.
        if (protectedView && !(head.shared && current.shared)) {
          stale = true;
          publish("Records changed · Review before saving");
          return;
        }
        const newer = await db.transaction("r", stores, load);
        if (!newer) return;
        current = newer;
        stale = false;
        publish("Updated from another tab");
      });
      if (!stale) await sync();
    } catch {
      publish("Could not refresh · Reload this tab");
    }
  }
  function protect(active: boolean) {
    protectedView = active;
    if (!active && stale) void refresh();
  }

  function publish(status: string, error?: string) {
    const next: View = {
      state: current?.state ?? null,
      status: stale ? "Records changed · Reopen this screen" : status,
      error,
      ...(current?.shared ? { email: current.shared.email } : {}),
    };
    // Checking for changes every few seconds must not redraw the screen.
    if (
      next.state === view.state &&
      next.status === view.status &&
      next.error === view.error &&
      next.email === view.email
    )
      return;
    view = next;
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function getSnapshot() {
    return view;
  }

  function sync(): Promise<void> {
    if (!current) return Promise.resolve();
    if (!online()) {
      publish("Offline · Saved on this device");
      return Promise.resolve();
    }
    if (uploading) return uploading;
    if (current.shared && shop) {
      uploading = share(shop).finally(() => {
        uploading = undefined;
      });
      return uploading;
    }
    if (!upload) {
      publish("On this device · Cloud not set up");
      return Promise.resolve();
    }
    if (acknowledged === current.revision) {
      publish("Online · All saved");
      return Promise.resolve();
    }
    if (retryAt > Date.now()) {
      publish(cloudBusyStatus);
      return Promise.resolve();
    }

    const uploadSnapshot = upload;
    // Schedule the work so subscribers always see the same in-flight promise.
    uploading = Promise.resolve().then(async () => {
      try {
        while (
          current &&
          !current.shared &&
          acknowledged < current.revision &&
          online()
        ) {
          const pending = current;
          publish("Saving online…");
          const accepted = await uploadSnapshot(pending);
          retryAt = 0;
          if (accepted !== pending.revision)
            throw new Error("Unexpected cloud version.");
          acknowledged = accepted;
        }
        publish(
          online() ? "Online · All saved" : "Offline · Saved on this device",
        );
      } catch (error) {
        if (error instanceof CloudBusyError) retryAt = error.retryAt;
        publish(
          online()
            ? retryAt > Date.now()
              ? cloudBusyStatus
              : "Saved here · Will retry"
            : "Offline · Saved on this device",
        );
      } finally {
        uploading = undefined;
      }
    });
    return uploading;
  }

  /** Sends this device's changes and takes in those of the other devices. */
  async function share(cloud: ShopCloud) {
    try {
      for (;;) {
        if (!current?.shared) return;
        const { seq } = current.shared;
        const sent = current.pending.slice(0, 200);
        if (sent.length) publish("Saving online…");
        const reply = await cloud.sync(current.deviceId, seq, sent);
        if (!reply) throw new Error("The shared shop is missing.");
        if (seq < reply.replacedSeq) {
          const copy = await cloud.read();
          if (!copy) throw new Error("The shared shop is missing.");
          await inTurn(() => takeCopy(seq, copy, sent));
        } else if (reply.changes.length || reply.seq !== seq)
          await inTurn(() => takeChanges(seq, reply));
        if (!current?.shared) return;
        if (current.shared.seq >= reply.seq && !current.pending.length) {
          if (reply.seq - reply.copySeq > copyEvery)
            void cloud.saveCopy(current.shared.seq, current.base).catch(() => {
              // Only a shortcut for new devices. The next sync tries again.
            });
          break;
        }
        if (!online()) break;
      }
      publish(
        online() ? "Online · All saved" : "Offline · Saved on this device",
      );
    } catch (error) {
      publish(
        !online()
          ? "Offline · Saved on this device"
          : error instanceof SignedOut
            ? signedOutStatus
            : "Saved here · Will retry",
      );
    }
  }

  /** True when another tab already took in these changes. */
  async function behind(seq: number) {
    if (!(await unchanged())) current = await load();
    return current?.shared?.seq !== seq;
  }

  async function takeChanges(seq: number, { changes, seq: latest }: SyncReply) {
    current = await db.transaction("rw", stores, async () => {
      if (await behind(seq)) return current;
      const before = current!;
      const own = new Map(before.pending.map((row) => [row.id, row]));
      const arrived = new Set(changes.map((change) => change.id));
      const pending = before.pending.filter((row) => !arrived.has(row.id));
      // Nothing from other devices came in between: the screen stays as it is.
      const inOrder = changes.every(
        (change, index) => before.pending[index]?.id === change.id,
      );
      const base =
        inOrder && !pending.length
          ? before.state
          : changes.reduce(merge, before.base);
      const next: Current = {
        ...before,
        revision: before.revision + 1,
        shared: {
          ...before.shared!,
          seq: changes.length < 500 ? latest : changes.at(-1)!.seq,
        },
        base,
        pending,
        state: inOrder ? before.state : pending.reduce(merge, base),
        logged: before.logged + changes.filter((c) => !own.has(c.id)).length,
      };
      if (next.logged > logLimit && !pending.length) return writeCopy(next);
      await db.log.bulkPut(
        changes.map((change) => lockRow({ ...own.get(change.id), ...change })),
      );
      await putHead(headOf(next));
      return next;
    });
    channel?.postMessage(current?.revision);
    publish(view.status);
  }

  /** Another device replaced all records, so start from the online copy. */
  async function takeCopy(seq: number, copy: ShopCopy, sent: Row[]) {
    current = await db.transaction("rw", stores, async () => {
      if (await behind(seq)) return current;
      // Everything sent is online now. It comes back with the next changes.
      const online = new Set(sent.map((row) => row.id));
      const pending = current!.pending.filter((row) => !online.has(row.id));
      const next = await writeCopy({
        ...current!,
        revision: current!.revision + 1,
        shared: { ...current!.shared!, seq: copy.seq },
        state: copy.state,
      });
      await db.log.bulkPut(pending.map(lockRow));
      return {
        ...next,
        pending,
        logged: pending.length,
        state: pending.reduce(merge, copy.state),
      };
    });
    channel?.postMessage(current?.revision);
    publish(view.status);
  }

  function init() {
    opening ??= db
      .transaction("rw", stores, async () => {
        const existing = await load();
        if (existing) {
          if (!(await getHead())) await putHead(headOf(existing));
          return existing;
        }
        return writeCopy({
          key: "demo",
          deviceId: createId(),
          revision: 1,
          state: fresh(),
        });
      })
      .then((row) => {
        current = row;
        publish("Saved on this device");
        void sync();
      })
      .catch(() => {
        opening = undefined;
        const error =
          "This browser could not open its saved records. Check that site storage is available, then reload.";
        publish("Could not open saved records", error);
        throw new Error(error);
      });
    return opening;
  }

  /** Runs one write at a time. A second tap on the same button is refused. */
  async function save<T>(write: () => Promise<T>): Promise<T> {
    if (writing)
      throw new Error("A change is already being saved. Please wait.");
    writing = true;
    try {
      await init();
      const result = await inTurn(write);
      channel?.postMessage(current!.revision);
      publish(
        current!.shared && online() ? "Saving online…" : "Saved on this device",
      );
      void sync();
      return result;
    } finally {
      writing = false;
    }
  }
  /** Keeps the message of a refused change, and hides storage details. */
  async function guarded<T>(work: (refuse: Refuse) => Promise<T>): Promise<T> {
    let refused: unknown;
    try {
      return await work((check) => {
        try {
          return check();
        } catch (error) {
          refused = error;
          throw error;
        }
      });
    } catch {
      throw (
        refused ?? new Error("Could not save on this device. Please try again.")
      );
    }
  }

  /** Saves one change and returns its id. Only the change itself is written. */
  const dispatch = (action: Action) =>
    save(() =>
      guarded(async (refuse) => {
        const [id, saved] = await db.transaction("rw", stores, async () => {
          let before = current!;
          if (!(await unchanged())) {
            if (!before.shared)
              refuse(() => {
                throw tabChanged();
              });
            // Another tab of a shared shop only took in newer changes.
            const newer = await load();
            if (!newer) throw new Error("Missing local records.");
            before = newer;
          }
          const row: Row = refuse(() => ({
            id: createId(),
            at: Date.now(),
            action: remember(before.state, action),
          }));
          const checked = refuse(() => apply(before.state, row.action, row));
          const next: Current = {
            ...before,
            revision: before.revision + 1,
            state: before.shared ? merge(before.state, row) : checked,
            logged: before.logged + 1,
          };
          if (!before.shared && next.logged > logLimit)
            return [row.id, await writeCopy(next)] as const;
          const n = await db.log.add({ ...lockRow(row) });
          await putHead(headOf(next));
          const pending = [...before.pending, { ...row, n }];
          return [row.id, { ...next, pending }] as const;
        });
        current = saved;
        return id;
      }),
    );

  /** Replaces every record: samples, a new shop or a backup. */
  async function replaceAll(
    update: (state: State) => State,
    recovery?: Backup,
  ): Promise<void> {
    if (current?.shared && shop) {
      const cloud = shop;
      await flush();
      return save(async () => {
        const { shared, pending, state } = current!;
        if (!shared || pending.length) throw tryAgain();
        const next = update(state);
        const seq = await cloud.replace(shared.seq, next).catch(() => {
          throw needsInternet();
        });
        if (!seq) throw tryAgain();
        await guarded(async () => {
          current = await db.transaction("rw", stores, () =>
            writeCopy({
              ...current!,
              revision: current!.revision + 1,
              shared: { ...shared, seq },
              state: next,
            }),
          );
        });
      });
    }
    return save(() =>
      guarded(async (refuse) => {
        current = await db.transaction("rw", stores, async () => {
          if (!(await unchanged()))
            refuse(() => {
              throw tabChanged();
            });
          const before = current!;
          const state = refuse(() => update(before.state));
          const original = recovery?.sameDevice;
          const revision = (original ? recovery.revision : before.revision) + 1;
          return writeCopy({
            ...before,
            deviceId: original ?? before.deviceId,
            revision,
            replacedAt: revision,
            state,
          });
        });
      }),
    );
  }
  const needsInternet = () =>
    new Error("Connect to the internet first. This changes every device.");
  const tryAgain = () =>
    new Error("Another device just saved a change. Try again.");
  /** Waits until this device has nothing left to send. */
  async function flush() {
    // A request that already runs may miss the newest change.
    if (uploading) await uploading;
    await sync();
    if (!online() || view.status !== "Online · All saved")
      throw needsInternet();
  }

  /** Joins the shop of an account, or puts these records online for it. */
  async function join(email: string, copy: ShopCopy | null) {
    if (!shop) throw needsInternet();
    const cloud = shop;
    await save(async () => {
      const state = copy
        ? checkBackup({
            state: copy.state,
            savedAt: copy.savedAt,
            revision: 1,
            sameDevice: null,
          }).state
        : current!.state;
      if (!copy) {
        const started = await cloud.start(state).catch(() => {
          throw new Error(
            "Could not reach the internet. Check the connection.",
          );
        });
        if (!started) throw tryAgain();
      }
      await guarded(async (refuse) => {
        current = await db.transaction("rw", stores, async () => {
          if (!(await unchanged()))
            refuse(() => {
              throw tabChanged();
            });
          const next = { ...current!, state };
          delete next.replacedAt;
          return writeCopy({
            ...next,
            revision: current!.revision + 1,
            shared: { email, seq: copy?.seq ?? 1 },
          });
        });
      });
    });
    // A demo upload may still run. Then bring the changes made after the copy.
    if (uploading) await uploading;
    await sync();
  }

  /** Stops sharing. The records stay online, and this device starts over. */
  async function leave() {
    await flush();
    await save(() =>
      guarded(async () => {
        current = await db.transaction("rw", stores, async () => {
          if (current!.pending.length) throw needsInternet();
          const revision = current!.revision + 1;
          acknowledged = 0;
          return writeCopy({
            key: "demo",
            deviceId: createId(),
            revision,
            replacedAt: revision,
            state: fresh(),
          });
        });
      }),
    );
  }

  return {
    subscribe,
    getSnapshot,
    init,
    dispatch,
    resetDemo: () => replaceAll(() => fresh()),
    /** Replaces the samples with the owner's shop. The owner PIN stays. */
    startShop: (shop: Omit<Shop, "pin">, varieties: Omit<Rice, "id">[]) =>
      replaceAll((state) =>
        openShop({ ...shop, pin: state.shop?.pin }, varieties, Date.now()),
      ),
    /** Loads a backup file. The owner PIN of this device stays. */
    loadFile: (backup: Backup) =>
      replaceAll((previous) => {
        const { state } = checkBackup(backup);
        const pin = previous.shop?.pin;
        return pin
          ? { ...state, shop: { ...(state.shop ?? { name: "Bigasan" }), pin } }
          : state;
      }),
    protect,
    refresh,
    restore: (backup: Backup, expected: State) =>
      replaceAll((state) => {
        if (
          state === null ||
          current?.state !== expected ||
          current.revision !== 1
        )
          throw new Error(
            "Recovery needs a fresh browser profile. Existing records were kept.",
          );
        return checkBackup(backup).state;
      }, backup),
    pristine: () => current?.revision === 1,
    join,
    leave,
    sync,
    close: () => {
      channel?.close();
      db.close();
    },
  };
}

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export function createCloud(endpoint: string, key: string) {
  const cooldownKey = `bigasan-pos.signup-retry:${endpoint}`;
  let localDeadline = 0;
  let waitMs = 60_000;
  function signupRetryAt() {
    try {
      return Math.max(
        localDeadline,
        Number(localStorage.getItem(cooldownKey)) || 0,
      );
    } catch {
      return localDeadline;
    }
  }
  function pauseSignup(retryAfter: string | null) {
    const now = Date.now();
    const advertised = !retryAfter
      ? 0
      : /^\d+$/.test(retryAfter)
        ? now + Number(retryAfter) * 1000
        : Date.parse(retryAfter);
    localDeadline = Math.max(
      signupRetryAt(),
      now + waitMs,
      Number.isFinite(advertised) ? advertised : 0,
    );
    waitMs = Math.min(waitMs * 2, 300_000);
    try {
      localStorage.setItem(cooldownKey, String(localDeadline));
    } catch {
      // The in-memory deadline also works when browser storage is unavailable.
    }
  }
  // Client and auth are loaded only in builds with cloud settings.
  let client:
    Promise<import("@supabase/supabase-js").SupabaseClient> | undefined;
  async function connected() {
    client ??= import("@supabase/supabase-js")
      .then(({ createClient }) =>
        createClient(endpoint, key, {
          global: {
            fetch: async (input, options) => {
              const timeout = AbortSignal.timeout(12_000);
              const signal = options?.signal
                ? AbortSignal.any([options.signal, timeout])
                : timeout;
              const response = await fetch(input, { ...options, signal });
              if (response.status === 429) {
                const requestUrl =
                  input instanceof Request ? input.url : String(input);
                if (new URL(requestUrl).pathname.endsWith("/auth/v1/signup"))
                  pauseSignup(response.headers.get("Retry-After"));
              }
              return response;
            },
          },
        }),
      )
      .catch((error: unknown) => {
        client = undefined;
        throw error;
      });
    const supabase = await client;
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      const retryAt = signupRetryAt();
      if (retryAt > Date.now()) throw new CloudBusyError(retryAt);
      const { error: signInError } = await supabase.auth.signInAnonymously();
      if (signInError) {
        const nextRetry = signupRetryAt();
        if (nextRetry > Date.now()) throw new CloudBusyError(nextRetry);
        throw signInError;
      }
      waitMs = 60_000;
    }
    return supabase;
  }
  let cursor: Checkpoint | null = null;
  let identity = "";
  async function upload(snapshot: DemoSnapshot) {
    const supabase = await connected();
    const owner = (await supabase.auth.getSession()).data.session?.user.id;
    const scope = owner + "-" + snapshot.deviceId;
    if (identity !== scope || !cursor) {
      const { data, error } = await supabase.rpc("demo_checkpoint", {
        incoming_device: snapshot.deviceId,
      });
      if (error) throw error;
      cursor = data;
      identity = scope;
    }
    if (cursor?.revision === snapshot.revision) return cursor.revision;
    const changes = cursor && changesSince(snapshot, cursor);
    if (cursor && changes) {
      const { data, error } = await supabase.rpc("save_demo_changes", {
        incoming_device: snapshot.deviceId,
        incoming_revision: snapshot.revision,
        base_revision: cursor.revision,
        changes,
      });
      if (error) throw error;
      if (data === snapshot.revision) {
        cursor = checkpoint(snapshot);
        return data;
      }
      cursor = null;
      if (data !== 0) throw new Error("Unexpected backup revision");
    }
    const { data: revision, error: syncError } = await supabase.rpc(
      "save_demo_snapshot",
      {
        incoming_device: snapshot.deviceId,
        incoming_revision: snapshot.revision,
        incoming_state: snapshot.state,
      },
    );
    if (syncError) throw syncError;
    cursor = revision === snapshot.revision ? checkpoint(snapshot) : null;
    return Number(revision);
  }
  return { upload, connected };
}
const vault = openedVault();
// The guest copy of the browser demo is not encrypted, so the installed app
// never sends one. It shares records only through an account.
const cloud =
  url && publishableKey && !vault ? createCloud(url, publishableKey) : null;
const account =
  url && publishableKey ? createShopCloud(url, publishableKey, vault) : null;
export const cloudConfigured = !!account;
/** The browser demo can bring back its online copy with a code. */
export const guestCopy = !!cloud;
export async function issueCode() {
  if (!cloud || !navigator.onLine)
    throw new Error("Connect to the internet to save a recovery code.");
  await store.sync();
  if (store.getSnapshot().status !== "Online · All saved")
    throw new Error("Wait until all records are saved online.");
  const { data, error } = await (
    await cloud.connected()
  ).rpc("issue_demo_code");
  if (error || !data)
    throw new Error(
      "Could not create a code. Check the connection and try again.",
    );
  return String(data);
}
export async function readBackup(code: string) {
  const token = code.trim().replace(/[ -]/g, "").toLowerCase();
  if (!cloud || !navigator.onLine)
    throw new Error("Connect to the internet to recover records.");
  if (!/^[a-f0-9]{64}$/.test(token))
    throw new Error("Enter the full 64-character recovery code.");
  const { data, error } = await (
    await cloud.connected()
  ).rpc("read_demo_backup", { recovery_code: token });
  if (error) throw new Error("Could not reach the backup. Try again.");
  if (!data)
    throw new Error("No backup matches this code. Check the latest code.");
  return checkBackup(data);
}
export async function recover(code: string, preview: Backup, expected: State) {
  const latest = await readBackup(code);
  if (
    latest.savedAt !== preview.savedAt ||
    latest.revision !== preview.revision
  )
    throw new Error("The backup changed. Preview it again.");
  await store.restore(latest, expected);
}
export const canRecover = () => store.pristine();

const store = createPosStore({
  // A new lock starts with new records. It cannot read the old ones.
  databaseName: vault ? "bigasan-pos-" + vault.id : "bigasan-pos-demo",
  online: () => navigator.onLine,
  upload: cloud?.upload,
  shop: account?.cloud,
  vault,
  fresh: isDemo ? seed : emptyShop,
});

/** Signs in, and returns the shop of this account when it has one. */
export async function openAccount(
  email: string,
  password: string,
  isNew: boolean,
): Promise<ShopCopy | LockedCopy | null> {
  if (!account || !navigator.onLine)
    throw new Error("Could not reach the internet. Check the connection.");
  const shared = store.getSnapshot().email;
  if (shared && shared !== email)
    throw new Error("Use the same email as before on this device.");
  await (isNew ? account.signUp : account.signIn)(email, password);
  if (shared) {
    await store.sync();
    return null;
  }
  const copy = await account.read().catch(() => {
    throw new Error("Could not open the shared shop. Try again.");
  });
  if (!copy) return null;
  const locked = "sealed" in copy.state;
  if (locked !== !!vault) {
    await forgetAccount();
    throw new Error(
      locked
        ? "This shop is locked. Open it in the installed app."
        : "This account was used in the browser and is not encrypted. Create a new account.",
    );
  }
  return copy;
}
/** Opens the online copy. Without a code it tries the one of this device. */
export async function unlockCopy(copy: LockedCopy, code?: string) {
  return openCopy(copy, code ?? vault!.code());
}
/** Joins a shop. `code` is the recovery code of the device that started it. */
export async function joinShop(
  email: string,
  copy: ShopCopy | null,
  code?: string,
) {
  const before = vault?.code();
  if (code) await vault?.useCode(code);
  try {
    await store.join(email, copy);
  } catch (error) {
    if (before && code) await vault?.useCode(before);
    throw error;
  }
}
export async function leaveShop() {
  await store.leave();
  await account?.signOut().catch(() => {});
}
/** Forgets a sign-in that was not finished. */
export const forgetAccount = () => account?.signOut().catch(() => {});

if (typeof window !== "undefined") {
  // Ask the browser not to clear the records when the device runs low on space.
  void navigator.storage?.persist?.().catch(() => false);
  window.addEventListener("online", () => {
    void store.sync();
  });
  window.addEventListener("offline", () => {
    void store.sync();
  });
  window.addEventListener("focus", () => {
    void store.refresh().then(store.sync);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void store.refresh().then(store.sync);
  });
  if (url && publishableKey) {
    let ticks = 0;
    window.setInterval(() => {
      ticks += 1;
      // A shared shop looks for sales of the other devices more often.
      if (!store.getSnapshot().email && ticks % 3) return;
      if (!document.hidden && navigator.onLine) void store.sync();
    }, 5_000);
  }
}

export const {
  subscribe,
  getSnapshot,
  init,
  dispatch,
  resetDemo,
  startShop,
  loadFile,
  sync,
  protect,
} = store;
