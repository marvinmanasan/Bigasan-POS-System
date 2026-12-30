import type { Action, State } from "./ledger";
import type { LockedCopy, ShopCloud, ShopCopy } from "./shopCloud";
import type { Sealed } from "./seal";
import type { Vault } from "./vault";

const copyLabel = "shop copy";
// The label holds the id and time, so the server cannot swap two changes or
// give one a different time.
const changeLabel = (change: { id: string; at: number }) =>
  `shop change ${change.id} ${change.at}`;

/** Encrypts records before they go online. The server stores the changes in
 * order, but it cannot read what was sold, to whom or for how much. */
export function sealedCloud(
  cloud: ShopCloud,
  vault: Pick<Vault, "sealShared" | "openShared">,
): ShopCloud {
  const lock = (state: State) =>
    vault.sealShared(copyLabel, state) as unknown as State;
  return {
    async read() {
      const copy = await cloud.read();
      return (
        copy && {
          ...copy,
          state: vault.openShared<State>(
            copyLabel,
            copy.state as unknown as Sealed,
          ),
        }
      );
    },
    start: (state) => cloud.start(lock(state)),
    async sync(device, after, changes) {
      const reply = await cloud.sync(
        device,
        after,
        changes.map(({ id, at, action }) => ({
          id,
          at,
          action: vault.sealShared(
            changeLabel({ id, at }),
            action,
          ) as unknown as Action,
        })),
      );
      return (
        reply && {
          ...reply,
          changes: reply.changes.map((change) => ({
            ...change,
            action: vault.openShared<Action>(
              changeLabel(change),
              change.action as unknown as Sealed,
            ),
          })),
        }
      );
    },
    replace: (base, state) => cloud.replace(base, lock(state)),
    saveCopy: (seq, state) => cloud.saveCopy(seq, lock(state)),
  };
}

/** Opens an online copy with a recovery code, before this device joins. */
export async function openCopy(
  copy: LockedCopy,
  code: string,
): Promise<ShopCopy> {
  const { sharedKey, unseal } = await import("./seal");
  const key = sharedKey(code);
  try {
    return { ...copy, state: unseal<State>(key, copyLabel, copy.state) };
  } catch {
    throw new Error("This recovery code does not match.");
  }
}
