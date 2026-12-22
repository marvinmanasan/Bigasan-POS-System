import { day } from "./format";
import type { Sale } from "./ledger";
import { paidBy, receiptNumber } from "./Receipt";
import { lastDays } from "./reportData";

export const periods = [
  "Today",
  "Yesterday",
  "Last 7 Days",
  "All Sales",
  "Choose Dates",
] as const;
export type Period = (typeof periods)[number];

export const payFilters = [
  "All",
  "Cash",
  "GCash",
  "Maya",
  "Credit",
  "Cancelled",
] as const;
export type PayFilter = (typeof payFilters)[number];

/** What the owner is looking at in Sales History. */
export type HistoryView = {
  period: Period;
  /** Used only by Choose Dates. Empty means no limit on that side. */
  from: string;
  to: string;
  query: string;
  paid: PayFilter;
  page: number;
};

export const startView: HistoryView = {
  period: "Today",
  from: "",
  to: "",
  query: "",
  paid: "All",
  page: 0,
};

/** First and last day shown. An empty side has no limit. */
export function dayRange(view: HistoryView, now: number): [string, string] {
  const today = day(now);
  if (view.period === "Today") return [today, today];
  if (view.period === "Yesterday") {
    const yesterday = lastDays(now, 2)[0];
    return [yesterday, yesterday];
  }
  if (view.period === "Last 7 Days") return [lastDays(now, 7)[0], today];
  if (view.period === "All Sales") return ["", ""];
  // Dates picked in the wrong order still mean the days between them.
  return view.from && view.to && view.from > view.to
    ? [view.to, view.from]
    : [view.from, view.to];
}

const matches = (s: Sale, query: string) =>
  [
    receiptNumber(s),
    s.id,
    s.customer ?? "",
    s.reference ?? "",
    ...s.lines.map((l) => l.name),
  ].some((text) => text.toLowerCase().includes(query));

const payGroup = (s: Sale) => (s.voided ? "Cancelled" : paidBy(s));

export type DayGroup = {
  day: string;
  sales: Sale[];
  /** Sales that count, without the cancelled ones. */
  count: number;
  total: number;
};

/** The sales to list, and the count and amount of every payment filter. */
export function viewSales(sales: Sale[], view: HistoryView, now: number) {
  const [from, to] = dayRange(view, now);
  const query = view.query.trim().toLowerCase();
  const found = sales.filter((s) => {
    const d = day(s.at);
    return (
      (!from || d >= from) && (!to || d <= to) && (!query || matches(s, query))
    );
  });
  const totals = Object.fromEntries(
    payFilters.map((name) => [name, { count: 0, total: 0 }]),
  ) as Record<PayFilter, { count: number; total: number }>;
  for (const s of found) {
    // Cancelled sales have their own number and never count as sales.
    const names = s.voided
      ? ["Cancelled" as const]
      : (["All", paidBy(s)] as const);
    for (const name of names) {
      totals[name].count += 1;
      totals[name].total += s.total;
    }
  }
  const list =
    view.paid === "All"
      ? found
      : found.filter((s) => payGroup(s) === view.paid);
  return { list, totals };
}

/** One page of sales by day. Day totals cover the whole day, not the page. */
export function byDay(list: Sale[], start: number, size: number): DayGroup[] {
  const groups = new Map<string, DayGroup>();
  list.forEach((s, i) => {
    const key = day(s.at);
    let group = groups.get(key);
    if (!group)
      groups.set(key, (group = { day: key, sales: [], count: 0, total: 0 }));
    if (!s.voided) {
      group.count += 1;
      group.total += s.total;
    }
    if (i >= start && i < start + size) group.sales.push(s);
  });
  return [...groups.values()].filter((group) => group.sales.length);
}
