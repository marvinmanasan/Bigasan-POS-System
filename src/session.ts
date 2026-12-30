import type { Vault } from "./vault";

// The installed app sets this after the password was accepted, before it loads
// the records. The browser demo has no lock, so there it stays empty.
let vault: Vault | undefined;
export const openedVault = () => vault;
export function setVault(next: Vault) {
  vault = next;
}
