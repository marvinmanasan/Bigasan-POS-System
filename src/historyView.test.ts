import { describe, expect, it } from "vitest";
import { byDay, startView, viewSales } from "./historyView";
import type { Sale } from "./ledger";

// Noon in Manila on 22 December 2026.
const now = Date.parse("2026-12-22T12:00:00+08:00");
const sale = (id: string, at: string, more: Partial<Sale> = {}): Sale => ({
  id,
  at: Date.parse(at + "+08:00"),
  lines: [
    {
      riceId: "r1",
      name: "Dinorado",
      unit: "Kilo",
      qty: 1,
      grams: 1000,
      price: 6000,
      total: 6000,
    } as Sale["lines"][number],
  ],
  total: 6000,
  cash: 6000,
  customer: null,
  wholesale: false,
  voided: false,
  ...more,
});
const sales = [
  sale("a", "2026-12-22T00:01:00", { customer: "Aling Nena", cash: 0 }),
  sale("b", "2026-12-21T23:59:00", { method: "GCash" }),
  sale("c", "2026-12-21T08:00:00", { voided: true }),
  sale("d", "2026-12-16T08:00:00"),
  sale("e", "2026-12-15T08:00:00"),
];
const ids = (view: Partial<typeof startView>) =>
  viewSales(sales, { ...startView, ...view }, now).list.map((s) => s.id);

describe("Sales History view", () => {
  it("splits days at Manila midnight", () => {
    expect(ids({})).toEqual(["a"]);
    expect(ids({ period: "Yesterday" })).toEqual(["b", "c"]);
    expect(ids({ period: "Last 7 Days" })).toEqual(["a", "b", "c", "d"]);
    expect(ids({ period: "All Sales" })).toHaveLength(5);
  });

  it("accepts open and reversed dates", () => {
    const period = "Choose Dates";
    expect(ids({ period, to: "2026-12-16" })).toEqual(["d", "e"]);
    expect(ids({ period, from: "2026-12-21", to: "2026-12-16" })).toEqual([
      "b",
      "c",
      "d",
    ]);
  });

  it("finds by customer and keeps cancelled sales out of the amounts", () => {
    expect(ids({ period: "All Sales", query: " nena " })).toEqual(["a"]);
    const view = { ...startView, period: "All Sales" as const };
    const { totals } = viewSales(sales, view, now);
    expect(totals.All).toEqual({ count: 4, total: 24000 });
    expect(totals.Cash.count).toBe(2);
    expect(totals.GCash.count).toBe(1);
    expect(totals.Credit.count).toBe(1);
    expect(totals.Cancelled).toEqual({ count: 1, total: 6000 });
    expect(ids({ ...view, paid: "Cancelled" })).toEqual(["c"]);
    // A cancelled cash sale is not a cash sale.
    expect(ids({ ...view, paid: "Cash" })).toEqual(["d", "e"]);
  });

  it("shows whole-day totals when a page ends inside a day", () => {
    const [today, yesterday, ...rest] = byDay(sales, 0, 2);
    expect(today).toMatchObject({ day: "2026-12-22", count: 1 });
    expect(yesterday.sales.map((s) => s.id)).toEqual(["b"]);
    expect(yesterday).toMatchObject({ count: 1, total: 6000 });
    expect(rest).toEqual([]);
    expect(byDay(sales, 2, 2)[0].sales.map((s) => s.id)).toEqual(["c"]);
  });
});
