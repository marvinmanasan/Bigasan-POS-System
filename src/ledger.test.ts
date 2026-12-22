import { describe, expect, it } from "vitest";
import { apply, balance, line, seed } from "./ledger";

function cashSale(state = seed()) {
  return apply(
    state,
    {
      type: "sale",
      lines: [line(state.rice[0], "Gantang", 2, false)],
      cash: 50_000,
      customer: null,
      wholesale: false,
    },
    { id: "cash-demo", at: 2_000_000_000_000 },
  );
}

function creditSale(name = "Aling Nena") {
  const opening = seed();
  return apply(
    opening,
    {
      type: "sale",
      lines: [line(opening.rice[0], "Kilo", 10, false)],
      cash: 0,
      customer: name,
      wholesale: false,
    },
    { id: "credit-demo", at: 2_000_000_000_000 },
  );
}

describe("measurements and pricing", () => {
  const [dinorado, , jasmine] = seed().rice;

  it("converts gantang and configurable sacks to grams", () => {
    expect(line(dinorado, "Gantang", 2, false).grams).toBe(4_500);
    expect(line(dinorado, "Gantang", 0.5, false).grams).toBe(1_125);
    expect(line(dinorado, "Gantang", 0.25, false).grams).toBe(563);
    expect(line(dinorado, "Sack", 3, false).grams).toBe(150_000);
    expect(line(jasmine, "Sack", 2, false).grams).toBe(50_000);
  });

  it("recalculates the total at the selected wholesale price", () => {
    expect(line(dinorado, "Kilo", 10, true)).toMatchObject({
      price: 5_600,
      total: 56_000,
    });
  });

  it("rounds a half centavo up and rejects unusable quantities", () => {
    expect(
      line({ ...dinorado, retail: 5_500 }, "Kilo", 0.001, false).total,
    ).toBe(6);
    for (const quantity of [0, -1, NaN, Infinity, 0.0009]) {
      expect(() => line(dinorado, "Kilo", quantity, false)).toThrow();
    }
  });
});

describe("checkout and stock", () => {
  it("records ₱270 and leaves 95.5 kg with ₱230 change", () => {
    const opening = seed();
    const sold = cashSale(opening);
    const sale = sold.sales[0];
    expect(sale.total).toBe(27_000);
    expect(sale.cash - sale.total).toBe(23_000);
    expect(sold.rice[0].stock).toBe(95_500);
    expect(opening.rice[0].stock).toBe(100_000);
    expect(sold.movements[0]).toMatchObject({ grams: -4_500, saleId: sale.id });
  });

  it("blocks short cash and overselling across multiple lines", () => {
    const state = seed();
    const rice = state.rice[0];
    const action = {
      type: "sale" as const,
      lines: [line(rice, "Kilo", 1, false)],
      customer: null,
      cash: 5_000,
      wholesale: false,
    };
    expect(() => apply(state, action)).toThrow("cover the sale total");
    const sack = line(rice, "Sack", 1, false);
    expect(() =>
      apply(state, { ...action, lines: [sack, sack, sack], cash: 1_000_000 }),
    ).toThrow("not enough Dinorado");
    expect(state.rice[0].stock).toBe(100_000);
  });

  it("records a delivery and flags the seeded low-stock variety via its threshold", () => {
    const state = seed();
    expect(state.rice[1].stock).toBeLessThanOrEqual(state.rice[1].low);
    const delivered = apply(state, {
      type: "deliver",
      riceId: "sinandomeng",
      grams: 150_000,
    });
    expect(delivered.rice[1].stock).toBe(162_000);
    expect(delivered.movements[0]).toMatchObject({
      grams: 150_000,
      type: "delivery",
    });
    expect(() =>
      apply(state, { type: "deliver", riceId: "dinorado", grams: -1 }),
    ).toThrow();
  });

  it("keeps the original receipt and refuses a stale price on a new sale", () => {
    const sold = cashSale();
    const edited = apply(sold, {
      type: "edit",
      rice: { ...sold.rice[0], retail: 6_800, stock: 0 },
    });
    expect(edited.sales[0].lines[0].price).toBe(6_000);
    expect(edited.rice[0].stock).toBe(95_500);
    expect(() =>
      apply(edited, {
        type: "sale",
        lines: sold.sales[0].lines,
        cash: 50_000,
        customer: null,
        wholesale: false,
      }),
    ).toThrow("price or weight changed");
  });

  it("restores the stock once and keeps the cancelled receipt", () => {
    const sold = cashSale();
    const cancelled = apply(sold, { type: "void", id: "cash-demo" });
    expect(cancelled.sales[0]).toMatchObject({ voided: true, total: 27_000 });
    expect(cancelled.rice[0].stock).toBe(100_000);
    expect(cancelled.movements[0]).toMatchObject({
      type: "void",
      grams: 4_500,
    });
    expect(() => apply(cancelled, { type: "void", id: "cash-demo" })).toThrow();
  });

  it("refuses cancellation with invalid stock or stock above the safe integer limit", () => {
    const sold = cashSale();
    for (const stock of [0.5, Number.MAX_SAFE_INTEGER]) {
      const invalid = {
        ...sold,
        rice: [{ ...sold.rice[0], stock }, ...sold.rice.slice(1)],
      };
      expect(() => apply(invalid, { type: "void", id: "cash-demo" })).toThrow();
      expect(invalid.sales[0].voided).toBe(false);
      expect(invalid.rice[0].stock).toBe(stock);
    }
  });
});

describe("customer credit", () => {
  it("matches customer names, applies installments and leaves stock unchanged", () => {
    const sold = creditSale("  Aling  nena ");
    expect(sold.customers).toEqual(seed().customers);
    expect(balance(sold, "Aling Nena")).toBe(60_000);
    expect(sold.rice[0].stock).toBe(90_000);

    const partial = apply(
      sold,
      { type: "pay", customer: "Aling Nena", amount: 20_000 },
      { at: 2_000_000_000_001 },
    );
    expect(balance(partial, "Aling Nena")).toBe(40_000);
    expect(partial.rice).toBe(sold.rice);
    expect(partial.movements).toBe(sold.movements);
    expect(partial.payments[0].amount).toBe(20_000);
    expect(() =>
      apply(partial, { type: "pay", customer: "Aling Nena", amount: 40_001 }),
    ).toThrow();
    expect(() => apply(partial, { type: "void", id: "credit-demo" })).toThrow(
      "paid since this sale",
    );
    const paid = apply(partial, {
      type: "pay",
      customer: "Aling Nena",
      amount: 40_000,
    });
    expect(balance(paid, "Aling Nena")).toBe(0);
    expect(paid.payments).toHaveLength(sold.payments.length + 2);
  });

  it("adds new customers and reverses unpaid credit on cancellation", () => {
    const sold = creditSale("Mang Cardo");
    expect(sold.customers).toContain("Mang Cardo");
    const cancelled = apply(sold, { type: "void", id: "credit-demo" });
    expect(balance(cancelled, "Mang Cardo")).toBe(0);
    expect(cancelled.rice[0].stock).toBe(100_000);
  });

  it("restores the same fictional starting numbers each time", () => {
    const now = Date.parse("2026-12-22T00:01:00+08:00");
    const midnight = Date.parse("2026-12-22T00:00:00+08:00");
    const opening = seed(now);
    expect(opening).toEqual(seed(now));
    expect(opening.rice).toHaveLength(5);
    expect(opening.rice[0].stock).toBe(100_000);
    expect(opening.rice[1].stock).toBe(12_000);
    const samples = opening.sales.filter((s) => !s.id.includes("history"));
    expect(samples).toHaveLength(12);
    // Two 30-day periods of history for the report charts.
    expect(opening.sales.at(-1)!.at).toBeLessThan(midnight - 60 * 86_400_000);
    expect(opening.sales.filter((sale) => sale.at >= midnight)).toHaveLength(3);
    expect(opening.sales.every((sale) => sale.at <= now)).toBe(true);
    expect(opening.payments[0].at).toBeLessThan(midnight);
    expect(balance(opening, "Aling Nena")).toBe(0);
    expect(balance(opening, "Mang Tony")).toBe(90_000);
    expect(balance(opening, "Ate Liza")).toBe(52_000);
    expect(seed(now + 86_400_000).rice).toEqual(opening.rice);
  });
});

it("keeps paid credit intact even when the device clock moved backward", () => {
  const sold = creditSale();
  const paid = apply(
    sold,
    { type: "pay", customer: "Aling Nena", amount: 20000 },
    { at: sold.sales[0].at - 60000 },
  );
  expect(balance(paid, "Aling Nena")).toBe(40000);
  expect(() => apply(paid, { type: "void", id: "credit-demo" })).toThrow(
    /paid since/,
  );
  expect(balance(paid, "Aling Nena")).toBe(40000);
});

it("rejects a duplicate at save time and protects older receipts without counts", () => {
  const sold = creditSale();
  const sale = sold.sales[0];
  expect(() =>
    apply(sold, {
      type: "sale",
      lines: sale.lines,
      customer: "  aling   NENA ",
      newCustomer: true,
      cash: 0,
      wholesale: false,
    }),
  ).toThrow(/already exists/);
  delete sale.paymentCountAtSale;
  const paid = apply(
    sold,
    { type: "pay", customer: "Aling Nena", amount: 20000 },
    { at: sale.at - 1 },
  );
  expect(() => apply(paid, { type: "void", id: sale.id })).toThrow(
    /paid since/,
  );
});

it("allows cancellation when the only installment preceded the new sale", () => {
  const sold = creditSale("Mang Tony");
  const cancelled = apply(sold, { type: "void", id: "credit-demo" });
  expect(balance(cancelled, "Mang Tony")).toBe(90000);
});
