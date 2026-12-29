import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";

// Encryption uses the audited noble libraries, not our own algorithms. They
// also run inside a database transaction, where the browser's own functions
// would close it.

/** An encrypted value. `v` allows a later format. */
export type Sealed = { v: 1; sealed: string };

const utf8 = new TextEncoder();
const nonceLength = 24;

export function toBase64(bytes: Uint8Array) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
export const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
export const randomBytes = (length: number) =>
  crypto.getRandomValues(new Uint8Array(length));
export const deriveKey = (secret: Uint8Array, salt: string, use: string) =>
  hkdf(sha256, secret, utf8.encode(salt), utf8.encode(use), 32);

/** Encrypts bytes. `label` says what they are, so that one encrypted value
 * cannot be put in the place of another. */
export function sealBytes(key: Uint8Array, label: string, bytes: Uint8Array) {
  const nonce = randomBytes(nonceLength);
  const box = xchacha20poly1305(key, nonce, utf8.encode(label)).encrypt(bytes);
  const whole = new Uint8Array(nonceLength + box.length);
  whole.set(nonce);
  whole.set(box, nonceLength);
  return toBase64(whole);
}
/** Throws when the key is wrong or when anything was changed. */
export function openBytes(key: Uint8Array, label: string, text: string) {
  const whole = fromBase64(text);
  return xchacha20poly1305(
    key,
    whole.subarray(0, nonceLength),
    utf8.encode(label),
  ).decrypt(whole.subarray(nonceLength));
}

export const seal = (
  key: Uint8Array,
  label: string,
  value: unknown,
): Sealed => ({
  v: 1,
  sealed: sealBytes(key, label, utf8.encode(JSON.stringify(value))),
});
export const unseal = <T>(key: Uint8Array, label: string, value: Sealed) =>
  JSON.parse(
    new TextDecoder().decode(openBytes(key, label, value.sealed)),
  ) as T;

export const isSealed = (value: unknown): value is Sealed =>
  !!value &&
  typeof value === "object" &&
  (value as Sealed).v === 1 &&
  typeof (value as Sealed).sealed === "string";

// Letters and numbers that are hard to confuse on paper: no I, L, O or U.
const letters = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const codeLength = 25;

/** A new recovery code with 125 random bits, as five groups of five. */
export function newCode() {
  const code = Array.from(
    randomBytes(codeLength),
    (byte) => letters[byte % letters.length],
  ).join("");
  return code.match(/.{5}/g)!.join("-");
}
/** Reads a typed code: any case, any spaces, and O or I for 0 or 1. */
export function readCode(text: string) {
  const code = text
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (
    code.length !== codeLength ||
    Array.from(code).some((letter) => !letters.includes(letter))
  )
    throw new Error("Enter the full 25-character recovery code.");
  return code.match(/.{5}/g)!.join("-");
}

/** The key for records that leave the device: backup files and online. */
export const sharedKey = (code: string) =>
  deriveKey(utf8.encode(readCode(code)), "bigasan-pos", "shared records");
/** The key that opens this device's own records without the password. */
export const recoveryKey = (code: string, vault: string) =>
  deriveKey(utf8.encode(readCode(code)), vault, "recovery");
