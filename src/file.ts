import { checkBackup, type Backup } from "./backup";
import type { State } from "./ledger";

const app = "bigasan-pos";

/** A backup file holds every record. The owner PIN stays on the device. */
export function backupFile(state: State, now = Date.now()) {
  const shop = { ...(state.shop ?? { name: "Demo Bigasan" }) };
  delete shop.pin;
  return JSON.stringify({
    app,
    savedAt: new Date(now).toISOString(),
    revision: 1,
    sameDevice: null,
    state: { ...state, shop },
  });
}

/** Reads a backup file, or explains that it cannot be used. */
export function readBackupFile(text: string): Backup {
  try {
    const value = JSON.parse(text) as { app?: string };
    if (value.app === app) return checkBackup(value);
  } catch {
    // A damaged file and a wrong file get the same plain message below.
  }
  throw new Error("This is not a complete Bigasan POS backup file.");
}
