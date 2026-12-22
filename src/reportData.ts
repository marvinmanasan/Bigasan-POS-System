import { day, stamp } from "./format";
import { livePayments, profit, type Sale, type State } from "./ledger";
import { toCsv } from "./csv";

const dayMs = 86_400_000;

/** Manila dates from `count - 1` days ago through today, oldest first. */
export function lastDays(now: number, count: number) {
  return Array.from({ length: count }, (_, i) =>
    day(now - (count - 1 - i) * dayMs),
  );
}

export function inRange(at: number, from: string, to: string) {
  const d = day(at);
  return d >= from && d <= to;
}

export function report(state: State, from: string, to: string) {
  const sales = state.sales.filter((s) => !s.voided && inRange(s.at, from, to));
  const methods = { Cash: 0, GCash: 0, Maya: 0, Credit: 0 };
  let total = 0;
  let discounts = 0;
  let downs = 0;
  let gross = 0;
  let uncosted = 0;
  let costed = 0;
  let grams = 0;
  const byRice = new Map<
    string,
    {
      id: string;
      name: string;
      grams: number;
      total: number;
      profit: number;
      /** Some of these sales had no rice cost, so the profit is not known. */
      uncosted: boolean;
    }
  >();
  for (const s of sales) {
    total += s.total;
    discounts += s.discount ?? 0;
    if (s.customer) {
      methods[s.method ?? "Cash"] += s.cash;
      downs += s.cash;
      methods.Credit += s.total - s.cash;
    } else methods[s.method ?? "Cash"] += s.total;
    const p = profit(s);
    if (p === null) uncosted++;
    else {
      gross += p;
      costed += s.total;
    }
    // Spread the discount over the lines by value for the per-rice view.
    const subtotal = s.lines.reduce((sum, l) => sum + l.total, 0);
    for (const l of s.lines) {
      grams += l.grams;
      const share = subtotal
        ? Math.round(((s.discount ?? 0) * l.total) / subtotal)
        : 0;
      const entry = byRice.get(l.riceId) ?? {
        id: l.riceId,
        name: l.name,
        grams: 0,
        total: 0,
        profit: 0,
        uncosted: false,
      };
      entry.grams += l.grams;
      entry.total += l.total - share;
      if (l.cost)
        entry.profit +=
          l.total -
          share -
          Number((BigInt(l.grams) * BigInt(l.cost) + 500n) / 1_000n);
      else entry.uncosted = true;
      byRice.set(l.riceId, entry);
    }
  }
  const collections = livePayments(state.payments)
    .filter((p) => inRange(p.at, from, to))
    .reduce((sum, p) => sum + p.amount, 0);
  const expenseList = (state.expenses ?? []).filter((e) =>
    inRange(e.at, from, to),
  );
  const counted = expenseList.filter((e) => !e.voidedAt);
  const expenses = counted.reduce((sum, e) => sum + e.amount, 0);
  return {
    sales,
    total,
    discounts,
    /** Paid at once on credit sales. Already part of the methods. */
    downs,
    gross,
    uncosted,
    /** Sales whose rice cost is known. Gross profit comes from these. */
    costed,
    grams,
    methods,
    collections,
    expenses,
    expenseList,
    expenseCount: counted.length,
    net: gross - expenses,
    rice: [...byRice.values()].sort((a, b) => b.total - a.total),
  };
}

export function dailySales(state: State, days: string[]) {
  const totals = new Map(days.map((d) => [d, 0]));
  for (const s of state.sales) {
    if (s.voided) continue;
    const d = day(s.at);
    if (totals.has(d)) totals.set(d, totals.get(d)! + s.total);
  }
  return days.map((d) => ({ day: d, total: totals.get(d)! }));
}

/** Moves a Manila date by whole days. */
const shift = (d: string, by: number) =>
  new Date(Date.parse(d + "T00:00:00Z") + by * dayMs)
    .toISOString()
    .slice(0, 10);

/** The same dates one month earlier. Dates that month lacks are left out. */
function monthBefore(days: string[]) {
  const [year, month] = days[0].split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 2, 1)).toISOString();
  const length = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();
  return days
    .map((d) => d.slice(8))
    .filter((date) => Number(date) <= length)
    .map((date) => start.slice(0, 8) + date);
}

/** The period to compare with: last month's dates, or the days just before. */
export const earlierDays = (days: string[], month = false) =>
  month ? monthBefore(days) : days.map((d) => shift(d, -days.length));

/**
 * Sales now against an earlier period. Today is not over yet, so the last
 * earlier day counts only up to the same time. Null without enough history.
 */
export function compareSales(
  state: State,
  days: string[],
  before: string[],
  now: number,
) {
  const live = state.sales.filter((s) => !s.voided);
  const first = live.reduce((min, s) => Math.min(min, s.at), Infinity);
  if (!before.length || first === Infinity || day(first) > before[0])
    return null;
  const clock = (at: number) => (at + 8 * 3_600_000) % dayMs;
  const current = new Set(days);
  const earlier = new Set(before);
  const partial = before.length === days.length ? before.at(-1) : undefined;
  let total = 0;
  let previous = 0;
  for (const s of live) {
    const d = day(s.at);
    if (current.has(d)) total += s.total;
    else if (earlier.has(d) && (d !== partial || clock(s.at) <= clock(now)))
      previous += s.total;
  }
  return { total, previous, change: total - previous };
}

/** Full days since the first sale, today not counted. */
function daysOpen(state: State, now: number) {
  const first = state.sales.reduce(
    (min, s) => (s.voided ? min : Math.min(min, s.at)),
    Infinity,
  );
  if (first === Infinity) return 0;
  return Math.round(
    (Date.parse(day(now) + "T00:00:00Z") -
      Date.parse(day(first) + "T00:00:00Z")) /
      dayMs,
  );
}

/** Hours in one column of the busy times chart. */
export const slotHours = 3;
export type Level = "none" | "quiet" | "normal" | "busy";
export type BusyCell = {
  /** 0 is Monday. */
  weekday: number;
  /** First hour of the column. */
  hour: number;
  count: number;
  level: Level;
};

/**
 * Number of sales by weekday and time over the last whole weeks, four at
 * most. Whole weeks give every weekday the same number of days. Null until
 * the shop has two weeks of sales.
 */
export function busyTimes(state: State, now: number) {
  const weeks = Math.min(4, Math.floor(daysOpen(state, now) / 7));
  if (weeks < 2) return null;
  const today = day(now);
  const from = shift(today, -weeks * 7);
  const to = shift(today, -1);
  const counts = new Map<string, number>();
  let start = 24;
  let end = 0;
  for (const s of state.sales) {
    if (s.voided || !inRange(s.at, from, to)) continue;
    const local = new Date(s.at + 8 * 3_600_000);
    const weekday = (local.getUTCDay() + 6) % 7;
    const hour = Math.floor(local.getUTCHours() / slotHours) * slotHours;
    start = Math.min(start, hour);
    end = Math.max(end, hour);
    const key = `${weekday}:${hour}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (!counts.size) return null;
  const max = Math.max(...counts.values());
  const hours: number[] = [];
  for (let hour = start; hour <= end; hour += slotHours) hours.push(hour);
  const rows = Array.from({ length: 7 }, (_, weekday) =>
    hours.map((hour): BusyCell => {
      const count = counts.get(`${weekday}:${hour}`) ?? 0;
      const level = !count
        ? "none"
        : count > (max * 2) / 3
          ? "busy"
          : count > max / 3
            ? "normal"
            : "quiet";
      return { weekday, hour, count, level };
    }),
  );
  const top = rows.flat().find((c) => c.count === max)!;
  return { weeks, hours, rows, top };
}

/**
 * How many days each rice lasts at the speed it sold over the last four
 * weeks. Null until the shop has two weeks of sales.
 */
export function stockDays(state: State, now: number) {
  if (daysOpen(state, now) < 14) return null;
  const today = day(now);
  const from = shift(today, -28);
  const to = shift(today, -1);
  const sold = new Map<string, number>();
  for (const s of state.sales)
    if (!s.voided && inRange(s.at, from, to))
      for (const l of s.lines)
        sold.set(l.riceId, (sold.get(l.riceId) ?? 0) + l.grams);
  const added = new Map<string, number>();
  for (const m of state.movements)
    added.set(m.riceId, Math.min(added.get(m.riceId) ?? Infinity, m.at));
  return state.rice
    .filter((r) => !r.archived)
    .map((r) => {
      // A newer variety is averaged over the days it has been on sale.
      const since = day(added.get(r.id) ?? now);
      const start = since > from ? since : from;
      const span =
        (Date.parse(today + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) /
        dayMs;
      const perDay = span > 0 ? (sold.get(r.id) ?? 0) / span : 0;
      const left = !r.stock ? 0 : perDay ? r.stock / perDay : null;
      return { id: r.id, name: r.name, stock: r.stock, left };
    })
    .sort((a, b) => (a.left ?? Infinity) - (b.left ?? Infinity));
}

const peso = (cents: number) => (cents / 100).toFixed(2);

/** Profit is left out unless the owner is signed in with the PIN. */
export function salesCsv(sales: Sale[], owner: boolean) {
  return toCsv(
    [
      "Receipt",
      "Date",
      "Status",
      "Payment",
      "Reference",
      "Customer",
      "Rice",
      "Kilos",
      "Discount",
      "Senior/PWD ID",
      "Total",
      "Cash or down payment",
      ...(owner ? ["Profit"] : []),
    ],
    sales.map((s) => {
      const p = profit(s);
      return [
        s.id,
        stamp(s.at),
        s.voided ? "Cancelled" : "Completed",
        s.customer ? "Credit" : (s.method ?? "Cash"),
        s.reference ?? "",
        s.customer ?? "",
        s.lines
          .map((l) =>
            l.unit === "Peso"
              ? `${l.name} PHP ${l.qty}`
              : `${l.name} ${l.qty} ${l.unit}`,
          )
          .join("; "),
        s.lines.reduce((sum, l) => sum + l.grams, 0) / 1000,
        peso(s.discount ?? 0),
        s.seniorId ?? "",
        peso(s.total),
        peso(s.cash),
        ...(owner ? [p === null ? "" : peso(p)] : []),
      ];
    }),
  );
}

export function paymentsCsv(state: State) {
  const live = new Set(livePayments(state.payments));
  return toCsv(
    ["Date", "Customer", "Method", "Amount", "Status"],
    state.payments
      .filter((p) => !p.reverses)
      .map((p) => [
        stamp(p.at),
        p.customer,
        p.method ?? "Cash",
        peso(p.amount),
        live.has(p) ? "Recorded" : "Cancelled",
      ]),
  );
}

export function stockCsv(state: State) {
  const names = new Map(state.rice.map((r) => [r.id, r.name]));
  return toCsv(
    ["Date", "Rice", "Type", "Kilos", "Reason", "Supplier", "Cost"],
    state.movements.map((m) => [
      stamp(m.at),
      m.riceName ?? names.get(m.riceId) ?? "",
      m.type,
      m.grams / 1000,
      m.reason ?? "",
      m.supplier ?? "",
      m.cost ? peso(m.cost) : "",
    ]),
  );
}

export function expensesCsv(state: State) {
  return toCsv(
    ["Date", "Category", "Note", "Amount", "Status"],
    (state.expenses ?? []).map((e) => [
      stamp(e.at),
      e.category,
      e.note ?? "",
      peso(e.amount),
      e.voidedAt ? "Cancelled" : "Recorded",
    ]),
  );
}
