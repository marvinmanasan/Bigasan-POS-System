/** What the installed app offers on top of the browser. */
export type Native = {
  kind: "computer" | "phone";
  /** 32 random bytes in base64, guarded by Windows or Android. */
  deviceSecret: () => Promise<string>;
  /** Saves the encrypted backup of one day. */
  saveBackup: (day: string, text: string) => Promise<void>;
  showBackups?: () => Promise<void>;
  /** For phones, where the page cannot save a file or print by itself. */
  saveFile?: (name: string, type: string, text: string) => Promise<void>;
  print?: () => Promise<void>;
  /** Calls back when the computer is locked or goes to sleep. */
  onLock?: (lock: () => void) => void;
};

let native: Native | undefined;
export const getNative = () => native;
export function setNative(next: Native) {
  native = next;
}

export function print() {
  if (native?.print) void native.print();
  else window.print();
}
