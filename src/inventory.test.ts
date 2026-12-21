import { test, expect } from "vitest";
import { seed, apply, line, balance } from "./ledger";
import { checkBackup } from "./backup";
import { changesSince, checkpoint } from "./changes";
const variety = {
  name: "Malagkit",
  retail: 7000,
  wholesale: 6200,
  sack: 25000,
  low: 5000,
  stock: 10000,
};
const create = () =>
  apply(seed(), { type: "addRice", rice: variety }, { id: "new" });
test("remove stock with a reason, archive at zero and recover the record", () => {
  const start = create();
  expect(start.rice.at(-1)?.name).toBe("Malagkit");
  const action = {
    type: "removeStock" as const,
    riceId: "new",
    reason: "Damaged sack",
    grams: 10000,
  };
  for (const grams of [-1, 0, 1.3, 10001, NaN])
    expect(() => apply(start, { ...action, grams })).toThrow();
  expect(() => apply(start, { ...action, reason: "  " })).toThrow();
  expect(() => apply(start, { type: "archive", riceId: "new" })).toThrow();
  const removed = apply(start, action);
  expect(removed.sales).toEqual(start.sales);
  expect(removed.movements[0]).toMatchObject({
    grams: -10000,
    type: "removal",
    reason: "Damaged sack",
  });
  expect(removed.rice.at(-1)?.stock).toBe(0);
  const archived = apply(removed, { type: "archive", riceId: "new" });
  expect(archived.rice.at(-1)?.archived).toBe(true);
  expect(() =>
    apply(archived, {
      type: "addRice",
      rice: { ...variety, name: " MALAGKIT " },
    }),
  ).toThrow("Open Archived in Stock to restore it.");
  expect(() =>
    apply(archived, { type: "deliver", riceId: "new", grams: 1000 }),
  ).toThrow();
  expect(() =>
    apply(archived, { type: "edit", rice: start.rice.at(-1)! }),
  ).toThrow();
  const restored = apply(archived, { type: "restoreRice", riceId: "new" });
  expect(restored.rice.at(-1)?.archived).toBe(false);
  const copy = {
    state: archived,
    savedAt: new Date().toISOString(),
    sameDevice: null,
    revision: 4,
  };
  expect(checkBackup(copy)).toBe(copy);
  const delta = changesSince(
    { ...copy, key: "demo", deviceId: "demo" },
    checkpoint({
      ...copy,
      key: "demo",
      deviceId: "demo",
      state: start,
      revision: 2,
    }),
  );
  expect(delta?.movements[0].grams).toBe(-10000);
  expect(delta?.rice.at(-1)?.archived).toBe(true);
  const damaged = structuredClone(copy);
  damaged.state.movements[0].reason = "";
  expect(() => checkBackup(damaged)).toThrow();
});
test("archiving keeps old receipts and cancelling restores the variety and credit", () => {
  const state = create();
  const sold = apply(state, {
    type: "sale",
    lines: [line(state.rice.at(-1)!, "Kilo", 10, false)],
    cash: 0,
    customer: "Aling Nena",
    wholesale: false,
  });
  const archived = apply(sold, { type: "archive", riceId: "new" });
  expect(archived.sales[0].lines[0].name).toBe("Malagkit");
  expect(balance(archived, "Aling Nena")).toBe(70000);
  const reversed = apply(archived, { type: "void", id: sold.sales[0].id });
  expect(reversed.rice.at(-1)).toMatchObject({ stock: 10000, archived: false });
  expect(balance(reversed, "Aling Nena")).toBe(0);
  expect(reversed.movements.slice(0, 2)).toMatchObject([
    { type: "void", riceName: "Malagkit" },
    { type: "sale", riceName: "Malagkit" },
  ]);
});
test("empty varieties allow delivery, reject invalid opening stock and prices", () => {
  for (const stock of [-1, 1.5, Infinity])
    expect(() =>
      apply(seed(), { type: "addRice", rice: { ...variety, stock } }),
    ).toThrow();
  expect(() =>
    apply(seed(), { type: "addRice", rice: { ...variety, wholesale: 0 } }),
  ).toThrow();
  const empty = apply(
    seed(),
    { type: "addRice", rice: { ...variety, stock: 0 } },
    { id: "new" },
  );
  const delivered = apply(empty, {
    type: "deliver",
    riceId: "new",
    grams: 25000,
  });
  expect(delivered.rice.at(-1)?.stock).toBe(25000);
  expect(delivered.movements[1].grams).toBe(0);
});

test("activity keeps new and legacy names through renames and incremental sync", () => {
  const start = create();
  const [legacy] = start.movements;
  delete legacy.riceName;
  const delivered = apply(start, {
    type: "deliver",
    riceId: "new",
    grams: 1000,
  });
  const rename = (state: typeof start, name: string) =>
    apply(state, { type: "edit", rice: { ...state.rice.at(-1)!, name } });
  const renamed = rename(delivered, "Sweet Rice");
  const renamedAgain = rename(renamed, "White Sweet Rice");
  expect(renamedAgain.movements).toBe(delivered.movements);
  expect(renamedAgain.movements[0].riceName).toBe("Malagkit");
  expect(renamedAgain.rice.at(-1)).toMatchObject({
    name: "White Sweet Rice",
    legacyMovementName: "Malagkit",
  });
  const snapshot = {
    state: renamedAgain,
    revision: 4,
    key: "demo" as const,
    deviceId: "demo",
  };
  const delta = changesSince(
    snapshot,
    checkpoint({ ...snapshot, state: delivered, revision: 2 }),
  );
  expect(delta?.movements).toHaveLength(0);
  expect(delta?.rice.at(-1)?.legacyMovementName).toBe("Malagkit");
  expect(
    checkBackup({
      state: renamedAgain,
      revision: 4,
      savedAt: new Date().toISOString(),
      sameDevice: null,
    }).state,
  ).toBe(renamedAgain);
});

test("restore rejects movement directions even when stock totals match", () => {
  const state = create();
  const copy = {
    state,
    revision: 2,
    savedAt: new Date().toISOString(),
    sameDevice: null,
  };
  expect(checkBackup(copy)).toBe(copy);
  const invalid = [
    { type: "opening", grams: -1 },
    { type: "delivery", grams: -1 },
    { type: "delivery", grams: 0 },
    { type: "void", grams: -1 },
    { type: "void", grams: 0 },
    { type: "sale", grams: 1 },
    { type: "sale", grams: 0 },
    { type: "removal", grams: 1 },
  ] as const;
  for (const movement of invalid) {
    const damaged = structuredClone(copy);
    damaged.state.movements.unshift({
      id: "incorrect",
      at: 0,
      riceId: "new",
      reason: "Example",
      ...movement,
    });
    damaged.state.rice.at(-1)!.stock += movement.grams;
    expect(() => checkBackup(damaged), JSON.stringify(movement)).toThrow(
      "backup is incomplete",
    );
  }
});
