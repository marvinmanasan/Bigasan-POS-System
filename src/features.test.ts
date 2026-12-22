import { describe, expect, it } from "vitest";
import {
  account,
  apply,
  balance,
  drawer,
  line,
  profit,
  seed,
  type Action,
} from "./ledger";
import { checkBackup } from "./backup";
import { day } from "./format";

const at = 2_000_000_000_000;
const today = day(at);
const backup = (state: ReturnType<typeof seed>) =>
  checkBackup({
    state,
    savedAt: new Date(at).toISOString(),
    revision: 2,
    sameDevice: null,
  });

function sell(extra: Partial<Extract<Action, { type: "sale" }>> = {}) {
  const state = seed(at);
  const lines = [line(state.rice[0], "Kilo", 2, false)];
  return apply(
    state,
    {
      type: "sale",
      lines,
      cash: 12_000,
      customer: null,
      wholesale: false,
      ...extra,
    },
    { id: "feature-sale", at },
  );
}

describe("payment methods and discounts", () => {
  it("records GCash with a reference and keeps it out of drawer cash", () => {
    const before = drawer(seed(at), today);
    const state = sell({ method: "GCash", reference: " 1234 5678 " });
    expect(state.sales[0]).toMatchObject({
      method: "GCash",
      reference: "1234 5678",
      total: 12_000,
    });
    const after = drawer(state, today);
    expect(after.cash).toBe(before.cash);
    expect(after.wallet).toBe(before.wallet + 12_000);
    expect(backup(state).state).toBe(state);
  });

  it("takes a peso discount off the total and profit", () => {
    const state = sell({ discount: 1_000, cash: 11_000 });
    expect(state.sales[0].total).toBe(11_000);
    // Two kilos of Dinorado cost ₱100 at ₱50 per kilo.
    expect(profit(state.sales[0])).toBe(1_000);
    expect(backup(state).state).toBe(state);
    expect(() => sell({ discount: 12_000 })).toThrow(/discount/);
    expect(() => sell({ discount: -1 })).toThrow(/discount/);
  });

  it("rejects an unknown payment method", () => {
    expect(() => sell({ method: "Card" as never })).toThrow(/method/);
  });
});

describe("credit down payments", () => {
  it("counts the down payment as cash and owes the rest", () => {
    const before = balance(seed(at), "Aling Nena");
    const state = sell({ customer: "Aling Nena", cash: 5_000 });
    expect(balance(state, "Aling Nena")).toBe(before + 7_000);
    expect(drawer(state, today).cash).toBe(
      drawer(seed(at), today).cash + 5_000,
    );
    expect(backup(state).state).toBe(state);
    expect(() => sell({ customer: "Aling Nena", cash: 12_000 })).toThrow(
      /down payment/,
    );
  });

  it("cancels a credit sale with a down payment", () => {
    const state = sell({ customer: "Aling Nena", cash: 5_000 });
    const cancelled = apply(state, { type: "void", id: "feature-sale" });
    expect(balance(cancelled, "Aling Nena")).toBe(
      balance(seed(at), "Aling Nena"),
    );
  });
});

describe("deliveries, expenses and closing", () => {
  it("records the supplier and updates the cost per kilo", () => {
    const state = apply(seed(at), {
      type: "deliver",
      riceId: "dinorado",
      grams: 50_000,
      supplier: "Nueva Ecija Mill",
      cost: 260_000,
    });
    // The old stock keeps its cost in the average: it was cheaper.
    expect(state.rice[0].cost).toBe(5_067);
    expect(state.movements[0]).toMatchObject({
      supplier: "Nueva Ecija Mill",
      cost: 260_000,
    });
    expect(backup(state).state).toBe(state);
  });

  it("closes the day against expected cash", () => {
    let state = sell();
    state = apply(
      state,
      { type: "expense", category: "Labor", amount: 2_000 },
      { at },
    );
    const flow = drawer(state, today);
    state = apply(
      state,
      { type: "close", day: today, opening: 100_000, counted: 99_000 },
      { at, id: "close-1" },
    );
    expect(state.closings?.[0]).toMatchObject({
      expected: 100_000 + flow.cash - flow.expenses,
      counted: 99_000,
    });
    expect(backup(state).state).toBe(state);
    expect(() =>
      apply(state, { type: "expense", category: "Labor", amount: 0 }),
    ).toThrow();
  });
});

describe("customers and store profile", () => {
  it("adds a customer with details and flags overdue credit", () => {
    let state = apply(seed(at), {
      type: "profile",
      isNew: true,
      profile: { name: "Kuya Ben", phone: "0917 123 4567", terms: 7 },
    });
    expect(state.customers).toContain("Kuya Ben");
    state = apply(
      state,
      {
        type: "sale",
        lines: [line(state.rice[0], "Kilo", 1, false)],
        cash: 0,
        customer: "Kuya Ben",
        wholesale: false,
      },
      { at: at - 10 * 86_400_000 },
    );
    expect(account(state, "Kuya Ben", at)).toMatchObject({
      due: 6_000,
      days: 10,
      overdue: true,
    });
    expect(() =>
      apply(state, {
        type: "profile",
        isNew: true,
        profile: { name: "kuya  ben" },
      }),
    ).toThrow(/already exists/);
    expect(() =>
      apply(state, {
        type: "profile",
        profile: { name: "Kuya Ben", phone: "call me" },
      }),
    ).toThrow(/phone/);
    expect(backup(state).state).toBe(state);
  });

  it("saves the store profile and a hashed PIN only", () => {
    const state = apply(seed(at), {
      type: "shop",
      shop: { name: "  Bigasan  ni Tito ", pin: "a".repeat(64) },
    });
    expect(state.shop).toEqual({
      name: "Bigasan ni Tito",
      pin: "a".repeat(64),
    });
    expect(() =>
      apply(state, { type: "shop", shop: { name: "X", pin: "1234" } }),
    ).toThrow(/PIN/);
  });

  it("rejects a backup whose discount does not match its total", () => {
    const state = sell({ discount: 1_000, cash: 11_000 });
    const damaged = {
      ...state,
      sales: [{ ...state.sales[0], discount: 500 }, ...state.sales.slice(1)],
    };
    expect(() => backup(damaged)).toThrow(/incomplete/);
  });
});
