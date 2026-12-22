/** SHA-256 of the owner PIN. The PIN itself is never stored. */
export async function hashPin(pin: string) {
  // Browsers offer hashing only on HTTPS pages and on localhost.
  if (!crypto.subtle)
    throw new Error(
      "The owner PIN needs a secure address. Open the app with https:// or on this computer.",
    );
  const bytes = new TextEncoder().encode("bigasan-pos:" + pin);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export const validPin = (pin: string) => /^\d{4,6}$/.test(pin);
