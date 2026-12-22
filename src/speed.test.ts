import { describe, expect, it } from "vitest";
import { day, stamp } from "./format";
import { setLang } from "./i18n";
import { account, accounts, apply, seed } from "./ledger";

const intlDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

describe("fast versions give the same answers", () => {
  it("names the same Manila day as the browser calendar", () => {
    const midnight = Date.UTC(2026, 11, 21, 16);
    const edges = [midnight - 1, midnight, midnight + 1];
    // Steps of about 11 hours cross every part of the day and leap years.
    const many = Array.from(
      { length: 20_000 },
      (_, i) => Date.UTC(2020, 0, 1) + i * 39_999_983,
    );
    for (const at of [...edges, ...many])
      expect(day(at)).toBe(intlDay.format(at));
    expect(() => day(NaN)).toThrow(RangeError);
  });

  it("follows a change of language in dates", () => {
    const at = Date.UTC(2026, 11, 22, 2);
    const expected = (name: string) =>
      new Date(at).toLocaleString(name, {
        timeZone: "Asia/Manila",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
    expect(stamp(at)).toBe(expected("en-US"));
    setLang("fil");
    expect(stamp(at)).toBe(expected("fil-PH"));
    setLang("en");
    expect(stamp(at)).toBe(expected("en-US"));
  });

  it("reads all customers at once as it reads them one by one", () => {
    const now = Date.UTC(2026, 11, 22, 4);
    let state = seed(now);
    state = apply(
      state,
      { type: "pay", customer: "Ate Liza", amount: 10_000 },
      { at: now },
    );
    state = apply(state, { type: "void", id: "demo-sale-3" }, { at: now });
    const later = now + 20 * 86_400_000;
    const all = accounts(state, state.customers, later);
    expect([...all.keys()]).toEqual(state.customers);
    for (const name of state.customers) {
      const { last, ...rest } = all.get(name)!;
      expect(rest).toEqual(account(state, name, later));
      expect(last).toBe(
        Math.max(
          0,
          ...state.sales
            .filter((s) => s.customer === name && !s.voided)
            .map((s) => s.at),
          ...state.payments.filter((p) => p.customer === name).map((p) => p.at),
        ),
      );
    }
    expect(all.get("Ate Liza")!.last).toBe(now);
  });
});
