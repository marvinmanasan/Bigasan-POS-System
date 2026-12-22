import { createId } from "./id";
import { checkBackup, type Backup } from "./backup";
import { checkpoint, changesSince, type Checkpoint } from "./changes";
import Dexie, { type Table } from "dexie";
import {
  apply,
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

type View = { state: State | null; status: string; error?: string };
type Upload = (snapshot: DemoSnapshot) => Promise<number>;
const cloudBusyStatus = "Saved here · Cloud busy";

class CloudBusyError extends Error {
  constructor(readonly retryAt: number) {
    super("Cloud is busy. Wait a moment and try again.");
  }
}
type StoreOptions = {
  databaseName: string;
  online: () => boolean;
  upload?: Upload;
};

class DemoDatabase extends Dexie {
  declare snapshots: Table<DemoSnapshot, "demo">;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ snapshots: "key" });
  }
}

export function createPosStore({ databaseName, online, upload }: StoreOptions) {
  const db = new DemoDatabase(databaseName);
  const listeners = new Set<() => void>();
  let view: View = { state: null, status: "Opening…" };
  let current: DemoSnapshot | undefined;
  let opening: Promise<void> | undefined;
  let uploading: Promise<void> | undefined;
  let writing = false;
  let acknowledged = 0;
  let retryAt = 0;
  let protectedView = false;
  let stale = false;
  const channel =
    typeof window !== "undefined" && typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel(databaseName)
      : null;
  if (channel) channel.onmessage = () => void refresh();
  async function refresh() {
    if (writing || !current) return;
    try {
      const newer = await db.snapshots.get("demo");
      if (!newer || writing || newer.revision <= current.revision) return;
      if (protectedView) {
        stale = true;
        publish("Records changed · Review before saving");
        return;
      }
      current = newer;
      stale = false;
      publish("Updated from another tab");
      await sync();
    } catch {
      publish("Could not refresh · Reload this tab");
    }
  }
  function protect(active: boolean) {
    protectedView = active;
    if (!active && stale) void refresh();
  }

  function publish(status: string, error?: string) {
    view = {
      state: current?.state ?? null,
      status: stale ? "Records changed · Reopen this screen" : status,
      error,
    };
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
    if (!upload) {
      publish("On this device · Cloud not set up");
      return Promise.resolve();
    }
    if (uploading) return uploading;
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
        while (current && acknowledged < current.revision && online()) {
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

  function init() {
    opening ??= db
      .transaction("rw", db.snapshots, async () => {
        const existing = await db.snapshots.get("demo");
        if (existing) return existing;
        const first: DemoSnapshot = {
          key: "demo",
          deviceId: createId(),
          revision: 1,
          state: seed(),
        };
        await db.snapshots.add(first);
        return first;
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

  async function save(
    update: (state: State) => State,
    replace = false,
    recovery?: Backup,
  ) {
    if (writing)
      throw new Error("A change is already being saved. Please wait.");
    writing = true;
    let validationError: unknown;
    try {
      await init();
      current = await db.transaction("rw", db.snapshots, async () => {
        // Reload inside the transaction to validate against the latest committed stock and balance.
        const previous = await db.snapshots.get("demo");
        if (!previous) throw new Error("Missing local records.");
        let state: State;
        try {
          // A second tab can commit while this tab still displays an old receipt or reset confirmation.
          if (
            previous.deviceId !== current?.deviceId ||
            previous.revision !== current.revision
          ) {
            throw new Error(
              "Records changed in another tab. Reload and review them before saving.",
            );
          }
          state = update(previous.state);
        } catch (error) {
          validationError = error;
          throw error;
        }
        const originalDevice = recovery?.sameDevice;
        const revision =
          (originalDevice ? recovery.revision : previous.revision) + 1;
        const next = {
          ...previous,
          deviceId: originalDevice ?? previous.deviceId,
          revision,
          state,
          ...(replace ? { replacedAt: revision } : {}),
        };
        await db.snapshots.put(next);
        return next;
      });
      channel?.postMessage(current.revision);
      publish("Saved on this device");
      void sync();
    } catch {
      throw (
        validationError ??
        new Error("Could not save on this device. Please try again.")
      );
    } finally {
      writing = false;
    }
  }

  return {
    subscribe,
    getSnapshot,
    init,
    dispatch: (action: Action) => save((state) => apply(state, action)),
    resetDemo: () => save(() => seed(), true),
    /** Replaces the samples with the owner's shop. The owner PIN stays. */
    startShop: (shop: Omit<Shop, "pin">, varieties: Omit<Rice, "id">[]) =>
      save(
        (state) =>
          openShop({ ...shop, pin: state.shop?.pin }, varieties, Date.now()),
        true,
      ),
    /** Loads a backup file. The owner PIN of this device stays. */
    loadFile: (backup: Backup) =>
      save((previous) => {
        const { state } = checkBackup(backup);
        const pin = previous.shop?.pin;
        return pin
          ? { ...state, shop: { ...(state.shop ?? { name: "Bigasan" }), pin } }
          : state;
      }, true),
    protect,
    refresh,
    restore: (backup: Backup, expected: State) =>
      save(
        (state) => {
          if (
            state === null ||
            current?.state !== expected ||
            current.revision !== 1
          )
            throw new Error(
              "Recovery needs a fresh browser profile. Existing records were kept.",
            );
          return checkBackup(backup).state;
        },
        true,
        backup,
      ),
    pristine: () => current?.revision === 1,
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
const cloud = url && publishableKey ? createCloud(url, publishableKey) : null;
export const cloudConfigured = !!cloud;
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
  databaseName: "bigasan-pos-demo",
  online: () => navigator.onLine,
  upload: cloud?.upload,
});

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
    window.setInterval(() => {
      if (!document.hidden && navigator.onLine) void store.sync();
    }, 15_000);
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
