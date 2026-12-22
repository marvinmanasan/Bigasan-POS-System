import { line, type Action, type Method, type Rice } from "./ledger";

const hour = 3_600_000;
const day = 24 * hour;

/** Days of fictional sales before today, enough for two 30-day periods. */
export const historyDays = 62;

export type Entry = { id: string; at: number; action: Action };

/** Sales per weekday, Sunday first. Weekends are the busy days. */
const salesPerDay = [7, 4, 4, 4, 5, 6, 9];
/** Opening hours, repeated by how often customers come at that hour. */
const weekdayHours = [6, 7, 7, 8, 9, 11, 13, 15, 16, 16, 17];
const weekendHours = [6, 7, 7, 8, 8, 8, 9, 9, 10, 11, 14, 16];
/** Varieties, repeated by how often customers ask for them. */
const picks = [
  ...Array<string>(7).fill("regular"),
  ...Array<string>(4).fill("sinandomeng"),
  ...Array<string>(4).fill("dinorado"),
  ...Array<string>(2).fill("jasmine"),
  ...Array<string>(2).fill("premium"),
];
const kilos = [2, 3, 4, 5, 5, 5, 8, 10, 10, 12];

/** The same sequence on every run, so the demo never changes by chance. */
function sequence(start: number) {
  let value = start;
  return (below: number) => {
    value = (value * 48_271) % 2_147_483_647;
    return value % below;
  };
}

/**
 * Fictional sales, deliveries and expenses for the days before today.
 * `closing` is the stock each variety must have when the history ends, so the
 * opening weights are worked out backwards from it.
 */
export function demoHistory(rice: Rice[], midnight: number) {
  const next = sequence(2026);
  const entries: Entry[] = [];
  const used = new Map<string, number>();
  for (let back = historyDays; back >= 1; back--) {
    const start = midnight - back * day;
    const weekday = new Date(start + 8 * hour).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    // The last week also has the hand-written sample sales. The older month
    // is a little slower, so the shop is growing.
    const count = salesPerDay[weekday] - (back < 7 ? 2 : back >= 30 ? 1 : 0);
    for (let n = 0; n < count; n++) {
      const hours = weekend ? weekendHours : weekdayHours;
      const at =
        start + hours[next(hours.length)] * hour + next(60) * (hour / 60);
      const pick = picks[next(picks.length)];
      const item = rice.find((r) => r.id === pick)!;
      const entry = line(item, "Kilo", kilos[next(kilos.length)], false);
      const id = `demo-history-${back}-${n}`;
      const roll = next(100);
      // Old credit is fully paid, so only the sample balances stay open.
      const customer =
        roll < 12 && back > 8 ? (n % 2 ? "Aling Nena" : "Ate Liza") : null;
      const method: Method = customer
        ? "Cash"
        : roll < 30
          ? "GCash"
          : roll < 36
            ? "Maya"
            : "Cash";
      entries.push({
        id,
        at,
        action: {
          type: "sale",
          lines: [entry],
          cash: customer ? 0 : entry.total,
          customer,
          wholesale: false,
          method,
        },
      });
      if (customer)
        entries.push({
          id: `${id}-paid`,
          at: at + 5 * day,
          action: { type: "pay", customer, amount: entry.total },
        });
      const key = `${back}:${item.id}`;
      used.set(key, (used.get(key) ?? 0) + entry.grams);
    }
    if (back >= 7 && (weekday === 1 || weekday === 6))
      entries.push({
        id: `demo-history-expense-${back}`,
        at: start + 12 * hour,
        action:
          weekday === 1
            ? {
                type: "expense",
                category: "Delivery",
                amount: 25_000,
                note: "Tricycle hauling",
              }
            : {
                type: "expense",
                category: "Labor",
                amount: 30_000,
                note: "Kargador",
              },
      });
    if (back === 12 || back === 42)
      entries.push({
        id: `demo-history-power-${back}`,
        at: start + 10 * hour,
        action: {
          type: "expense",
          category: "Utilities",
          amount: 85_000,
          note: "Electricity",
        },
      });
  }
  // Walk back from the closing weight. A day that would start with more than
  // the shop usually keeps had a delivery that morning.
  const opening = rice.map((item) => {
    let stock = item.stock;
    for (let back = 1; back <= historyDays; back++) {
      stock += used.get(`${back}:${item.id}`) ?? 0;
      const grams = item.sack * (item.sack < 50_000 ? 2 : 1);
      if (stock < item.stock + grams || stock - grams < item.low) continue;
      stock -= grams;
      entries.push({
        id: `demo-history-delivery-${back}-${item.id}`,
        at: midnight - back * day + 5 * hour,
        action: {
          type: "deliver",
          riceId: item.id,
          grams,
          supplier: "Sample Rice Mill",
          cost: (grams / 1_000) * item.cost!,
        },
      });
    }
    return { ...item, stock };
  });
  return { opening, entries };
}
