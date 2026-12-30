import type { SupabaseClient } from "@supabase/supabase-js";
import type { Change } from "./merge";
import { sealedCloud } from "./sealedCloud";
import type { State } from "./ledger";
import type { Sealed } from "./seal";
import type { Vault } from "./vault";

export type NumberedChange = Change & { seq: number };
export type ShopCopy = { seq: number; state: State; savedAt: string };
/** The online copy of a shop whose records are encrypted. */
export type LockedCopy = Omit<ShopCopy, "state"> & { state: Sealed };
export type SyncReply = {
  seq: number;
  copySeq: number;
  replacedSeq: number;
  changes: NumberedChange[];
};
/** The online side of a shop that several devices share. */
export type ShopCloud = {
  /** Null when the account has no shop yet. */
  read: () => Promise<ShopCopy | null>;
  start: (state: State) => Promise<boolean>;
  sync: (
    device: string,
    after: number,
    changes: Change[],
  ) => Promise<SyncReply | null>;
  /** The new number, or 0 when another device saved something first. */
  replace: (base: number, state: State) => Promise<number>;
  saveCopy: (seq: number, state: State) => Promise<void>;
};

/** The sign-in is missing or no longer valid. Local records stay. */
export class SignedOut extends Error {
  constructor() {
    super("Sign in again to share records.");
  }
}

/** Keeps the sign-in encrypted as well. */
const lockedStorage = (vault: Vault) => ({
  getItem(name: string) {
    const text = localStorage.getItem(name);
    if (!text) return null;
    try {
      return vault.open<string>(name, JSON.parse(text) as Sealed);
    } catch {
      return null; // From an earlier lock. The owner signs in again.
    }
  },
  setItem: (name: string, value: string) =>
    localStorage.setItem(name, JSON.stringify(vault.seal(name, value))),
  removeItem: (name: string) => localStorage.removeItem(name),
});

/** Sign-in and requests for the shared shop. Its session is kept apart from
 * the guest session that saves the demo copy. */
export function createShopCloud(endpoint: string, key: string, vault?: Vault) {
  let client: Promise<SupabaseClient> | undefined;
  const connect = () =>
    (client ??= import("@supabase/supabase-js")
      .then(({ createClient }) =>
        createClient(endpoint, key, {
          auth: {
            storageKey: "bigasan-pos.shop",
            ...(vault ? { storage: lockedStorage(vault) } : {}),
          },
          global: {
            fetch: (input, options) => {
              const timeout = AbortSignal.timeout(20_000);
              return fetch(input, {
                ...options,
                signal: options?.signal
                  ? AbortSignal.any([options.signal, timeout])
                  : timeout,
              });
            },
          },
        }),
      )
      .catch((error: unknown) => {
        client = undefined;
        throw error;
      }));

  async function call<T>(name: string, values: object = {}): Promise<T> {
    const supabase = await connect();
    const { data: auth, error: failed } = await supabase.auth.getSession();
    // A failed refresh without internet is not a sign-out.
    if (failed && failed.status !== 400) throw failed;
    if (!auth.session) throw new SignedOut();
    const { data, error, status } = await supabase.rpc(name, values);
    if (status === 401) throw new SignedOut();
    if (error) throw error;
    return data as T;
  }

  const plain: ShopCloud = {
    read: () => call("read_shop"),
    start: (state) => call("start_shop", { first_copy: state }),
    sync: (device, after, changes) =>
      call("sync_shop", {
        incoming_device: device,
        after_seq: after,
        changes: changes.map(({ id, at, action }) => ({ id, at, action })),
      }),
    replace: async (base, state) =>
      Number(await call("replace_shop", { base_seq: base, new_copy: state })),
    saveCopy: (seq, state) =>
      call("save_shop_copy", { at_seq: seq, new_copy: state }),
  };

  const cloud = vault ? sealedCloud(plain, vault) : plain;
  /** The online copy as it is stored, so possibly still encrypted. */
  const read = () => call<ShopCopy | LockedCopy | null>("read_shop");

  const offline = () =>
    new Error("Could not reach the internet. Check the connection.");

  async function signIn(email: string, password: string) {
    const supabase = await connect().catch(() => {
      throw offline();
    });
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (!error) return;
    if (error.code === "email_not_confirmed")
      throw new Error("Open the link in your email first, then sign in.");
    if (error.status === 400)
      throw new Error("The email or password is wrong.");
    if (error.status === 429)
      throw new Error("Too many tries. Wait a few minutes, then try again.");
    throw offline();
  }

  async function signUp(email: string, password: string) {
    const supabase = await connect().catch(() => {
      throw offline();
    });
    const { data, error } = await supabase.auth.signUp({ email, password });
    // With email confirmation on, a known address returns no identities.
    if (
      error?.code === "user_already_exists" ||
      (data.user && !data.session && !data.user.identities?.length)
    )
      throw new Error("This email already has an account. Sign in instead.");
    if (error?.code === "weak_password")
      throw new Error("Choose a longer password that is harder to guess.");
    if (error?.status === 429)
      throw new Error("Too many tries. Wait a few minutes, then try again.");
    if (error?.status === 400 || error?.status === 422)
      throw new Error("Check the email address and password.");
    if (error) throw offline();
    if (!data.session)
      throw new Error("Open the link in your email first, then sign in.");
  }

  async function signOut() {
    // This device only. Other devices stay signed in.
    await (await connect()).auth.signOut({ scope: "local" });
  }

  return { cloud, read, signIn, signUp, signOut };
}
