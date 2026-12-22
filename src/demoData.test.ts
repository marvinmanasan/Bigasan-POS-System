import { describe, expect, it } from "vitest";
import {
  exampleCount,
  hasSamples,
  sampleReports,
  sampleSale,
} from "./demoData";
import { day } from "./format";
import { busyTimes, lastDays, report, stockDays } from "./reportData";
import { filipino } from "./i18n";
import { openShop, seed } from "./ledger";

const at = 2_000_000_000_000;

describe("demo data", () => {
  it("offers a different named example on each tap", () => {
    const names = Array.from(
      { length: exampleCount },
      (_, n) => sampleSale(seed(at), n)!.name,
    );
    expect(new Set(names).size).toBe(exampleCount);
    for (const name of names) expect(filipino).toHaveProperty([name]);
  });

  it("switches to other rice when the usual one is sold out", () => {
    const state = seed(at);
    state.rice = state.rice.map((r) =>
      r.id === "dinorado" ? { ...r, stock: 0 } : r,
    );
    expect(sampleSale(state, 0)!.items[0].riceId).toBe("sinandomeng");
    state.rice = state.rice.map((r) => ({ ...r, stock: 0 }));
    expect(sampleSale(state, 0)).toBeNull();
  });

  it.each([
    ["just after midnight", "2026-12-22T00:01:00+08:00"],
    ["in the afternoon", "2026-12-22T17:00:00+08:00"],
    ["on the first of a month", "2027-03-01T09:00:00+08:00"],
  ])("fills every report %s", (_, time) => {
    const now = Date.parse(time);
    const state = sampleReports(now);
    for (const from of [day(now), lastDays(now, 7)[0], lastDays(now, 30)[0]]) {
      const r = report(state, from, day(now));
      for (const amount of Object.values(r.methods))
        expect(amount).toBeGreaterThan(0);
      expect(r.discounts).toBeGreaterThan(0);
      expect(r.collections).toBeGreaterThan(0);
      expect(r.expenses).toBeGreaterThan(0);
      expect(r.net).toBeGreaterThan(0);
      expect(r.uncosted).toBe(0);
    }
    expect(busyTimes(state, now)).not.toBeNull();
    expect(stockDays(state, now)!.every((x) => x.left)).toBe(true);
    expect(state.closings!.length).toBeGreaterThan(1);
  });

  it("is only for the fictional records", () => {
    const state = seed(at);
    expect(hasSamples(state)).toBe(true);
    const own = openShop({ name: "Own" }, [
      {
        name: "Rice",
        retail: 5_000,
        wholesale: 5_000,
        sack: 50_000,
        low: 0,
        stock: 0,
      },
    ]);
    expect(hasSamples(own)).toBe(false);
  });
});
