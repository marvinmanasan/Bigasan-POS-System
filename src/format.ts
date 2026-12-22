import { locale } from "./i18n";

const currency = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
export const money = (cents: number) => currency.format(cents / 100);
const whole = new Intl.NumberFormat("en-PH");
/** A number with commas, such as "12,246". */
export const count = (n: number) => whole.format(n);
/** Whole pesos, such as "₱12,226". Short form for phones: "₱12.2k". */
export const roundPesos = (cents: number, short = false) => {
  const pesos = Math.round(cents / 100);
  return short && pesos >= 10_000
    ? `₱${(pesos / 1_000).toLocaleString("en-PH", { maximumFractionDigits: pesos < 100_000 ? 1 : 0 })}k`
    : `₱${count(pesos)}`;
};
const weight = new Intl.NumberFormat("en-PH", { maximumFractionDigits: 3 });
export const kg = (grams: number) => weight.format(grams / 1000) + " kg";

const dayMs = 86_400_000;
/** Manila is always 8 hours ahead of UTC. It has no daylight saving time. */
const manilaOffset = 8 * 3_600_000;
const dayNames = new Map<number, string>();
/**
 * The Manila date, such as "2026-12-22". Reports ask for the day of every
 * sale, so this counts whole days instead of formatting each time.
 */
export function day(at: number) {
  const n = Math.floor((at + manilaOffset) / dayMs);
  let name = dayNames.get(n);
  if (name === undefined) {
    name = new Date(n * dayMs).toISOString().slice(0, 10);
    dayNames.set(n, name);
  }
  return name;
}
export const untilMidnight = (at: number) =>
  dayMs - ((at + manilaOffset) % dayMs);

/**
 * Formats Manila dates and times in the chosen language. Making a formatter
 * is slow, so each language makes its own once.
 */
export function dateFormat(options: Intl.DateTimeFormatOptions) {
  const made = new Map<string, Intl.DateTimeFormat>();
  return (at: number | Date) => {
    const name = locale();
    let format = made.get(name);
    if (!format) {
      format = new Intl.DateTimeFormat(name, {
        timeZone: "Asia/Manila",
        ...options,
      });
      made.set(name, format);
    }
    return format.format(at);
  };
}
export const stamp = dateFormat({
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
