import { locale } from "./i18n";

const currency = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
export const money = (cents: number) => currency.format(cents / 100);
/** Whole pesos, such as "₱12,226". Short form for phones: "₱12.2k". */
export const roundPesos = (cents: number, short = false) => {
  const pesos = Math.round(cents / 100);
  return short && pesos >= 10_000
    ? `₱${(pesos / 1_000).toLocaleString("en-PH", { maximumFractionDigits: pesos < 100_000 ? 1 : 0 })}k`
    : `₱${pesos.toLocaleString("en-PH")}`;
};
export const kg = (grams: number) =>
  (grams / 1000).toLocaleString("en-PH", { maximumFractionDigits: 3 }) + " kg";
const manilaDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const day = (at: number) => manilaDay.format(at);
export const untilMidnight = (at: number) =>
  86400000 - ((at + 28800000) % 86400000);
export const stamp = (at: number) =>
  new Date(at).toLocaleString(locale(), {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/** Digits with up to `places` decimals as a whole number, or null. */
export function fixed(value: string, places: number) {
  if (!new RegExp(`^\\d+(\\.\\d{0,${places}})?$`).test(value)) return null;
  const [integer, fraction = ""] = value.split(".");
  const result =
    Number(integer) * 10 ** places + Number(fraction.padEnd(places, "0"));
  return Number.isSafeInteger(result) ? result : null;
}
