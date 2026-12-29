import type { Backup } from "./backup";
import { describe, expect, it } from "vitest";
import {
  activeCustomers,
  apply,
  balance,
  drawer,
  line,
  openShop,
  seed,
  seniorDiscount,
  type Action,
  type Rice,
  type State,
} from "./ledger";
import { checkBackup } from "./backup";
import { salesCsv } from "./reportData";
import { backupFile, readBackupFile } from "./file";
import { day } from "./format";

const at = 2_000_000_000_000;
const today = day(at);
const act = (state: State, action: Action, time = at) =>
  apply(state, action, { at: time });
const roundTrip = (state: State) =>
  checkBackup({
    state,
    savedAt: new Date(at).toISOString(),
    revision: 1,
    sameDevice: null,
  });
const sale = (
  state: State,
  lines = [line(state.rice[0], "Kilo", 2, false)],
  extra: Partial<Extract<Action, { type: "sale" }>> = {},
): Action => ({
  type: "sale",
  lines,
  cash: 100_000,
  customer: null,
  newCustomer: false,
  wholesale: false,
  ...extra,
});

describe("peso amounts and sack prices", () => {
  it("sells exactly the peso amount and rounds the weight to grams", () => {
    const state = seed(at);
    const entry = line(state.rice[0], "Peso", 50, false);
    expect(entry).toMatchObject({ total: 5_000, grams: 833 });
    const next = act(state, sale(state, [entry]));
    expect(next.sales[0].total).toBe(5_000);
    expect(next.rice[0].stock).toBe(state.rice[0].stock - 833);
    expect(() => roundTrip(next)).not.toThrow();
  });

  it("refuses parts of a centavo", () => {
    expect(() => line(seed(at).rice[0], "Peso", 50.005, false)).toThrow(
      "Enter a peso amount",
    );
  });

  it("uses the sack price for sacks only", () => {
    const rice = seed(at).rice.find((r) => r.sackPrice)!;
    expect(line(rice, "Sack", 1, false).total).toBe(rice.sackPrice);
    expect(line(rice, "Kilo", 50, false).total).toBe(50 * rice.retail);
  });
});

describe("Senior and PWD discount", () => {
  it("is 5% with a cap of ₱125", () => {
    expect(seniorDiscount(12_000)).toBe(600);
    expect(seniorDiscount(1_000_000)).toBe(12_500);
  });

  it("needs an ID and keeps to the cap", () => {
    const state = seed(at);
    const give = (discount: number, seniorId?: string) =>
      act(state, sale(state, undefined, { discount, senior: true, seniorId }));
    expect(() => give(600)).toThrow("ID number");
    expect(() => give(601, "SC-1")).toThrow("5%");
    const next = give(600, " SC-1 ");
    expect(next.sales[0]).toMatchObject({ senior: true, seniorId: "SC-1" });
    expect(() => roundTrip(next)).not.toThrow();
  });
});

describe("cancelled entries", () => {
  it("cancels a payment by adding a reversal", () => {
    const state = seed(at);
    const owed = balance(state, "Mang Tony");
    const paid = act(state, {
      type: "pay",
      customer: "Mang Tony",
      amount: 10_000,
    });
    const undone = act(paid, {
      type: "voidPayment",
      id: paid.payments[0].id,
    });
    expect(undone.payments).toHaveLength(paid.payments.length + 1);
    expect(balance(undone, "Mang Tony")).toBe(owed);
    expect(drawer(undone, today)).toEqual(drawer(state, today));
    expect(() => roundTrip(undone)).not.toThrow();
    expect(() =>
      act(undone, { type: "voidPayment", id: paid.payments[0].id }),
    ).toThrow("already cancelled");
  });

  it("takes a cancelled expense out of the drawer", () => {
    const state = seed(at);
    const spent = act(state, {
      type: "expense",
      category: "Delivery",
      amount: 15_000,
    });
    const undone = act(spent, {
      type: "voidExpense",
      id: spent.expenses![0].id,
    });
    expect(drawer(undone, today).expenses).toBe(drawer(state, today).expenses);
    expect(undone.expenses![0].voidedAt).toBe(at);
  });
});

describe("cash drawer", () => {
  it("counts the refund of an earlier cash sale on the day it is cancelled", () => {
    const state = seed(at);
    const sold = act(state, sale(state));
    const later = at + 86_400_000;
    const refunded = act(sold, { type: "void", id: sold.sales[0].id }, later);
    expect(drawer(refunded, today)).toEqual(drawer(sold, today));
    expect(drawer(refunded, day(later)).cash).toBe(-12_000);
  });

  it("subtracts a delivery paid from the drawer when closing", () => {
    const state = seed(at);
    const delivered = act(state, {
      type: "deliver",
      riceId: "dinorado",
      grams: 50_000,
      cost: 260_000,
      fromDrawer: true,
    });
    const closed = act(delivered, {
      type: "close",
      day: today,
      opening: 300_000,
      counted: 0,
    });
    const flow = drawer(state, today);
    expect(closed.closings![0].expected).toBe(
      300_000 + flow.cash - flow.expenses - 260_000,
    );
  });
});

describe("customers", () => {
  it("removes a paid customer and brings the name back when used again", () => {
    const state = seed(at);
    expect(() =>
      act(state, { type: "removeCustomer", name: "Mang Tony" }),
    ).toThrow("Collect the balance");
    const gone = act(state, { type: "removeCustomer", name: "Aling Nena" });
    expect(gone.customers).toContain("Aling Nena");
    expect(activeCustomers(gone)).not.toContain("Aling Nena");
    expect(() => roundTrip(gone)).not.toThrow();
    const back = act(gone, {
      type: "profile",
      isNew: true,
      profile: { name: "aling nena" },
    });
    expect(activeCustomers(back)).toContain("Aling Nena");
  });
});

describe("exports and backup files", () => {
  it("leaves profit out of the staff export", () => {
    const { sales } = seed(at);
    expect(salesCsv(sales, true)).toContain("Profit");
    expect(salesCsv(sales, false)).not.toContain("Profit");
  });

  it("reads its own file back without the owner PIN", () => {
    const state = act(seed(at), {
      type: "shop",
      shop: { name: "Demo Bigasan", pin: "a".repeat(64) },
    });
    const text = backupFile(state, at);
    expect(text).not.toContain("aaaa");
    const { state: read } = readBackupFile(text) as Backup;
    expect(read.sales).toEqual(state.sales);
    expect(read.shop?.pin).toBeUndefined();
    expect(() => readBackupFile("{}")).toThrow("not a complete");
    expect(() => readBackupFile(text.slice(0, -9))).toThrow("not a complete");
  });
});

describe("shop setup", () => {
  it("starts clean with the owner's rice", () => {
    const rice: Omit<Rice, "id"> & { id?: string } = { ...seed(at).rice[0] };
    delete rice.id;
    const state = openShop({ name: "Bigasan ni Ana" }, [rice], at);
    expect(state).toMatchObject({ sales: [], payments: [], customers: [] });
    expect(state.rice).toHaveLength(1);
    expect(state.rice[0].stock).toBe(rice.stock);
    expect(() => roundTrip(state)).not.toThrow();
  });
});
