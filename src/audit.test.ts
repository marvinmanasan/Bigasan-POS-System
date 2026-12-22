import { expect, it } from "vitest";
import { seed, apply, line, balance } from "./ledger";
import { day, untilMidnight } from "./format";
import { summarize } from "./summary";
import { checkBackup } from "./backup";
import { checkpoint, changesSince } from "./changes";
import { createId } from "./id";

it("rejects damaged backups before a local write", () => {
  const sample = {
    revision: 1,
    savedAt: new Date().toISOString(),
    sameDevice: null,
    state: seed(),
  };
  expect(checkBackup(sample)).toBe(sample);
  const bad = structuredClone(sample);
  bad.state.rice[0].stock += 1;
  expect(() => checkBackup(bad)).toThrow();
  sample.state.sales[0].lines[0].total = 1;
  expect(() => checkBackup(sample)).toThrow();
  expect(() => checkBackup(null)).toThrow();
});
it("keeps rice names distinct regardless of whitespace or case", () => {
  const state = seed();
  const rice = state.rice[0];
  expect(() =>
    apply(state, {
      type: "edit",
      rice: { ...rice, name: "  REGULAR   milled " },
    }),
  ).toThrow("already exists");
  expect(
    apply(state, { type: "edit", rice: { ...rice, name: " Dinorado " } })
      .rice[0].name,
  ).toBe("Dinorado");
});
it("rolls totals at Manila midnight without losing credit", () => {
  const end = Date.parse("2026-12-21T15:59:59.999Z");
  const state = seed(end);
  expect(untilMidnight(end)).toBe(1);
  expect(untilMidnight(end + 1)).toBe(86400000);
  const before = summarize(state, day(end));
  expect(before.cash).toBe(17500);
  const next = summarize(state, day(end + 1));
  expect(next.sales).toHaveLength(0);
  expect(next.cash).toBe(0);
  for (const c of next.customers) expect(c.due).toBe(balance(state, c.name));
});
it("keeps a one-sale upload small with 10000 earlier receipts", () => {
  // Expenses are always sent whole, so they stay out of this check.
  const state = { ...seed(), expenses: [] };
  const prior = state.sales[0];
  state.sales = Array.from({ length: 10000 }, (_, i) => ({
    ...prior,
    id: String(i),
  }));
  const before = {
    key: "demo" as const,
    deviceId: createId(),
    revision: 10001,
    state,
  };
  const next = apply(state, {
    type: "sale",
    customer: null,
    lines: [line(state.rice[0], "Kilo", 1, false)],
    cash: 6000,
    wholesale: false,
  });
  const delta = changesSince(
    { ...before, revision: 10002, state: next },
    checkpoint(before),
  );
  expect(delta?.sales).toHaveLength(1);
  expect(delta?.movements).toHaveLength(1);
  const bytes = new TextEncoder();
  const size = bytes.encode(JSON.stringify(delta)).length;
  const full = bytes.encode(JSON.stringify(next)).length;
  expect(size).toBeLessThan(2500);
  expect(size).toBeLessThan(full / 100);
  expect(
    summarize(next, day(Date.now())).customers.find(
      (c) => c.name === prior.customer,
    )?.due,
  ).toBe(balance(next, prior.customer!));
});
