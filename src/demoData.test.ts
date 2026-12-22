import { describe, expect, it } from "vitest";
import { exampleCount, hasSamples, sampleSale } from "./demoData";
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
