import { checkBackup, type Backup } from "./backup";
import type { State } from "./ledger";
import { unnamed } from "./mode";
import type { Sealed } from "./seal";
import type { Vault } from "./vault";

const app = "bigasan-pos";
const label = "backup file";
/** A backup file that needs a recovery code. */
export type LockedFile = Sealed & { app: typeof app };

/** A backup file holds every record. The owner PIN stays on the device. With
 * a vault the file is encrypted, and the recovery code opens it anywhere. */
export function backupFile(
  state: State,
  now = Date.now(),
  vault?: Pick<Vault, "sealShared">,
) {
  const shop = { ...(state.shop ?? { name: unnamed }) };
  delete shop.pin;
  const content = {
    app,
    savedAt: new Date(now).toISOString(),
    revision: 1,
    sameDevice: null,
    state: { ...state, shop },
  };
  return JSON.stringify(
    vault ? { app, ...vault.sealShared(label, content) } : content,
  );
}

/** Reads a backup file, or explains that it cannot be used. */
export function readBackupFile(text: string): Backup | LockedFile {
  try {
    const value = JSON.parse(text) as { app?: string; sealed?: string };
    if (value.app === app)
      return typeof value.sealed === "string"
        ? (value as LockedFile)
        : checkBackup(value);
  } catch {
    // A damaged file and a wrong file get the same plain message below.
  }
  throw new Error("This is not a complete Bigasan POS backup file.");
}

/** Opens an encrypted backup file with the code of the device that saved it. */
export async function openBackupFile(file: LockedFile, code: string) {
  const { sharedKey, unseal } = await import("./seal");
  const key = sharedKey(code);
  let content: unknown;
  try {
    content = unseal(key, label, file);
  } catch {
    throw new Error("This recovery code does not match.");
  }
  return checkBackup(content);
}
