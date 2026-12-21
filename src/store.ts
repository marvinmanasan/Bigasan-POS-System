import Dexie, { type Table } from "dexie";
import { apply, seed, type Action, type State } from "./ledger";

export type DemoSnapshot = {
  key: "demo";
  deviceId: string;
  revision: number;
  state: State;
};

type View = { state: State | null; status: string; error?: string };
type Upload = (snapshot: DemoSnapshot) => Promise<number>;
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

function createDeviceId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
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

  function publish(status: string, error?: string) {
    view = { state: current?.state ?? null, status, error };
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

    const uploadSnapshot = upload;
    // Schedule the work so subscribers always see the same in-flight promise.
    uploading = Promise.resolve().then(async () => {
      try {
        while (current && acknowledged < current.revision && online()) {
          const pending = current;
          publish("Saving online…");
          const accepted = await uploadSnapshot(pending);
          if (accepted !== pending.revision)
            throw new Error("Unexpected cloud version.");
          acknowledged = accepted;
        }
        publish(
          online() ? "Online · All saved" : "Offline · Saved on this device",
        );
      } catch {
        publish(
          online()
            ? "Saved here · Will retry"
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
          deviceId: createDeviceId(),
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

  async function save(update: (state: State) => State) {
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
          state = update(previous.state);
        } catch (error) {
          validationError = error;
          throw error;
        }
        const next = { ...previous, revision: previous.revision + 1, state };
        await db.snapshots.put(next);
        return next;
      });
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
    resetDemo: () => save(() => seed()),
    sync,
    close: () => db.close(),
  };
}

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

function createUploader(endpoint: string, key: string): Upload {
  // Client and auth are loaded only in builds with cloud settings.
  let client:
    Promise<import("@supabase/supabase-js").SupabaseClient> | undefined;
  return async (snapshot) => {
    client ??= import("@supabase/supabase-js")
      .then(({ createClient }) =>
        createClient(endpoint, key, {
          global: {
            fetch: (input, options) => {
              const timeout = AbortSignal.timeout(12_000);
              const signal = options?.signal
                ? AbortSignal.any([options.signal, timeout])
                : timeout;
              return fetch(input, { ...options, signal });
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
      const { error: signInError } = await supabase.auth.signInAnonymously();
      if (signInError) throw signInError;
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
    return Number(revision);
  };
}

const store = createPosStore({
  databaseName: "bigasan-pos-demo",
  online: () => navigator.onLine,
  upload:
    url && publishableKey ? createUploader(url, publishableKey) : undefined,
});

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    void store.sync();
  });
  window.addEventListener("offline", () => {
    void store.sync();
  });
  window.addEventListener("focus", () => {
    void store.sync();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void store.sync();
  });
  if (url && publishableKey) {
    window.setInterval(() => {
      if (!document.hidden && navigator.onLine) void store.sync();
    }, 15_000);
  }
}

export const { subscribe, getSnapshot, init, dispatch, resetDemo, sync } =
  store;
