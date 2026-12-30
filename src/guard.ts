import { backupFile } from "./file";
import { day } from "./format";
import { getNative } from "./native";
import { openedVault } from "./session";
import { getSnapshot, subscribe } from "./store";
import type { State } from "./ledger";

const key = "bigasan-pos.lock-after";
export const lockChoices = [5, 15, 60] as const;

/** Minutes without a touch or key before the app locks. */
export function lockAfter(): number {
  const saved = Number(localStorage.getItem(key));
  return lockChoices.find((n) => n === saved) ?? 15;
}
export const setLockAfter = (minutes: number) =>
  localStorage.setItem(key, String(minutes));

/** A reload removes the key and every record from memory. */
export const lockNow = () => location.reload();

function watchIdle() {
  let last = Date.now();
  const check = () => {
    // Real time, because timers stop while a phone sleeps.
    if (Date.now() - last > lockAfter() * 60_000) lockNow();
  };
  const active = () => {
    check();
    last = Date.now();
  };
  for (const type of ["pointerdown", "keydown", "wheel"])
    window.addEventListener(type, active, { capture: true, passive: true });
  document.addEventListener("visibilitychange", check);
  window.setInterval(check, 10_000);
}

export type BackupStatus = { at?: number; failed: boolean };
let backup: BackupStatus = { failed: false };
const listeners = new Set<() => void>();
export const getBackupStatus = () => backup;
export function onBackup(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Saves an encrypted backup file soon after every change. */
function keepBackups(wait = 60_000) {
  const vault = openedVault()!;
  const { saveBackup } = getNative()!;
  let saved: State | undefined;
  let timer: number | undefined;
  async function save() {
    timer = undefined;
    const { state } = getSnapshot();
    if (!state || state === saved) return;
    try {
      await saveBackup(day(Date.now()), backupFile(state, Date.now(), vault));
      saved = state;
      backup = { at: Date.now(), failed: false };
    } catch {
      backup = { ...backup, failed: true };
      timer = window.setTimeout(() => void save(), wait * 5);
    }
    listeners.forEach((listener) => listener());
  }
  const plan = () => {
    if (getSnapshot().state === saved) return;
    timer ??= window.setTimeout(() => void save(), saved ? wait : 2_000);
  };
  subscribe(plan);
  plan();
}

/** Runs in the installed app only, from the moment it is unlocked. */
export function startGuard() {
  watchIdle();
  getNative()!.onLock?.(lockNow);
  keepBackups();
}
