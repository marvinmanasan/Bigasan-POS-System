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
  let gross = 0;
  let uncosted = 0;
  let grams = 0;
  const byRice = new Map<
    string,
    { id: string; name: string; grams: number; total: number; profit: number }
  >();
  for (const s of sales) {
    total += s.total;
    discounts += s.discount ?? 0;
    if (s.customer) {
      methods[s.method ?? "Cash"] += s.cash;
      methods.Credit += s.total - s.cash;
    } else methods[s.method ?? "Cash"] += s.total;
    const p = profit(s);
    if (p === null) uncosted++;
    else gross += p;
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
      };
      entry.grams += l.grams;
      entry.total += l.total - share;
      if (l.cost)
        entry.profit +=
          l.total -
          share -
          Number((BigInt(l.grams) * BigInt(l.cost) + 500n) / 1_000n);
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
    gross,
    uncosted,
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
