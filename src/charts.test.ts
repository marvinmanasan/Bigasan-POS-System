import { describe, expect, it } from "vitest";
import { account, apply, line, openShop, seed, type State } from "./ledger";
import { checkBackup } from "./backup";
import { day, roundPesos } from "./format";
import { bestDay, salesBars } from "./salesBars";
import {
  busyTimes,
  compareSales,
  earlierDays,
  lastDays,
  report,
  stockDays,
} from "./reportData";

const dayMs = 86_400_000;
const now = Date.parse("2026-12-22T14:00:00+08:00");
const rice = {
  name: "Dinorado",
  retail: 6_000,
  wholesale: 5_600,
  cost: 5_000,
  sack: 50_000,
  low: 10_000,
  stock: 500_000,
};
const shop = (at = now - 40 * dayMs) =>
  openShop({ name: "Test" }, [rice], at) as State;
const sell = (state: State, at: number, kilos: number) =>
  apply(
    state,
    {
      type: "sale",
      lines: [line(state.rice[0], "Kilo", kilos, false)],
      cash: 100_000_000,
      customer: null,
      wholesale: false,
    },
    { at },
  );

describe("comparing with an earlier period", () => {
  it("lists the days before, or the same dates last month", () => {
    expect(earlierDays(["2026-12-31", "2027-01-01"])).toEqual([
      "2026-12-29",
      "2026-12-30",
    ]);
    expect(earlierDays(["2027-01-01", "2027-01-02"], true)).toEqual([
      "2026-12-01",
      "2026-12-02",
    ]);
    // February has no 29th to 31st in 2027.
    const march = Array.from(
      { length: 31 },
      (_, i) => `2027-03-${String(i + 1).padStart(2, "0")}`,
    );
    expect(earlierDays(march, true)).toHaveLength(28);
  });

  it("counts the last earlier day only up to the same time", () => {
    const yesterday = now - dayMs;
    let state = sell(shop(), now - 3 * dayMs, 1);
    state = sell(state, yesterday - 3_600_000, 1);
    state = sell(state, yesterday + 3_600_000, 5);
    state = sell(state, now - 60_000, 3);
    const days = [day(now)];
    expect(compareSales(state, days, earlierDays(days), now)).toEqual({
      total: 18_000,
      previous: 6_000,
      change: 12_000,
    });
  });

  it("says nothing when the shop is too new to compare", () => {
    const days = lastDays(now, 7);
    expect(compareSales(shop(), days, earlierDays(days), now)).toBeNull();
    const state = sell(shop(), now - 2 * dayMs, 1);
    expect(compareSales(state, days, earlierDays(days), now)).toBeNull();
  });
});

describe("sales bars", () => {
  const sales = (count: number) =>
    lastDays(now, count).map((d, i) => ({ day: d, total: (i + 1) * 100 }));

  it("shows a week by day and names today", () => {
    const bars = salesBars(sales(7), day(now));
    expect(bars.map((b) => b.label)).toEqual([
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
      "Mon",
      "Today",
    ]);
    expect(bars[0].detail).toBe("Dec 16");
    expect(bars.map((b) => b.today).indexOf(true)).toBe(6);
  });

  it("adds up days in longer ranges without losing any", () => {
    for (let count = 1; count <= 31; count++) {
      const days = sales(count);
      const bars = salesBars(days, day(now));
      expect(bars.length).toBeLessThanOrEqual(7);
      expect(bars.reduce((sum, b) => sum + b.value, 0)).toBe(
        days.reduce((sum, d) => sum + d.total, 0),
      );
    }
    expect(salesBars(sales(30), day(now)).map((b) => b.days)).toEqual([
      5, 5, 5, 5, 5, 5,
    ]);
  });

  it("finds the best day and shortens large amounts", () => {
    expect(bestDay(sales(7))?.day).toBe(day(now));
    expect(bestDay([{ day: day(now), total: 0 }])).toBeNull();
    expect(roundPesos(1_222_650)).toBe("₱12,227");
    expect(roundPesos(1_222_650, true)).toBe("₱12.2k");
    expect(roundPesos(222_600, true)).toBe("₱2,226");
  });
});

describe("busy times", () => {
  it("waits for two weeks of sales", () => {
    expect(busyTimes(shop(), now)).toBeNull();
    expect(busyTimes(sell(shop(), now - 13 * dayMs, 1), now)).toBeNull();
    expect(busyTimes(sell(shop(), now - 14 * dayMs, 1), now)).not.toBeNull();
  });

  it("counts sales by Manila weekday and time, without today", () => {
    let state = shop();
    for (const week of [1, 2, 3]) {
      const saturday = Date.parse("2026-12-19T00:00:00+08:00");
      const at = saturday - (week - 1) * 7 * dayMs;
      state = sell(state, at + 6 * 3_600_000, 1);
      state = sell(state, at + 8.9 * 3_600_000, 1);
      state = sell(state, at + 9 * 3_600_000, 1);
    }
    state = sell(state, now - 22 * dayMs, 1);
    state = sell(state, now, 1);
    const busy = busyTimes(state, now)!;
    expect(busy.weeks).toBe(3);
    expect(busy.hours).toEqual([6, 9]);
    expect(busy.top).toMatchObject({
      weekday: 5,
      hour: 6,
      count: 6,
      level: "busy",
    });
    expect(busy.rows[5][1]).toMatchObject({ count: 3, level: "normal" });
    // Tuesday is today, and today is not over.
    expect(busy.rows[1][0]).toMatchObject({ count: 0, level: "none" });
  });
});

describe("days of stock left", () => {
  it("divides stock by the average kilos sold per day", () => {
    let state = shop();
    for (let back = 28; back >= 1; back--)
      state = sell(state, now - back * dayMs, 10);
    // 500 kg less 280 kg sold leaves 220 kg, at 10 kg a day.
    expect(stockDays(state, now)![0].left).toBeCloseTo(22);
    expect(stockDays(shop(), now)).toBeNull();
  });

  it("averages a new variety over its own days", () => {
    let state = sell(shop(), now - 30 * dayMs, 1);
    state = apply(
      state,
      { type: "addRice", rice: { ...rice, name: "Jasmine", stock: 100_000 } },
      { id: "new", at: now - 4 * dayMs },
    );
    state = apply(
      state,
      {
        type: "sale",
        lines: [line(state.rice[1], "Kilo", 20, false)],
        cash: 1_000_000,
        customer: null,
        wholesale: false,
      },
      { at: now - 2 * dayMs },
    );
    // 20 kg over 4 days is 5 kg a day, and 80 kg is left.
    const lasting = stockDays(state, now)!;
    expect(lasting[0]).toMatchObject({ name: "Jasmine", left: 16 });
    expect(lasting[1].left).toBeNull();
  });
});

describe("profit without a rice cost", () => {
  it("keeps uncosted sales out of the money chart", () => {
    let state = sell(shop(), now, 2);
    const uncosted = { ...state.rice[0] };
    delete uncosted.cost;
    state = apply(state, { type: "edit", rice: uncosted });
    state = sell(state, now, 1);
    const r = report(state, day(now), day(now));
    expect(r).toMatchObject({ total: 18_000, costed: 12_000, gross: 2_000 });
    expect(r.rice[0].uncosted).toBe(true);
  });
});

describe("demo history", () => {
  it("fills every chart on each day of the week", () => {
    for (let add = 0; add < 7; add++) {
      const at = now + add * dayMs;
      const state = seed(at);
      expect(() =>
        checkBackup({
          state,
          savedAt: new Date(at).toISOString(),
          revision: 1,
          sameDevice: null,
        }),
      ).not.toThrow();
      expect(state.rice.map((r) => r.cost)).toEqual([
        5_000, 4_600, 5_400, 4_000, 4_800,
      ]);
      for (const count of [1, 7, 30]) {
        const days = lastDays(at, count);
        expect(compareSales(state, days, earlierDays(days), at)).not.toBeNull();
      }
      const month = lastDays(at, 30);
      expect(report(state, month[0], day(at)).net).toBeGreaterThan(0);
      expect(busyTimes(state, at)!.top.weekday).toBeGreaterThanOrEqual(5);
      expect(stockDays(state, at)![0].name).toBe("Sinandomeng");
      expect(state.closings!.map((c) => c.counted - c.expected)).toEqual([
        -2_000, 0,
      ]);
    }
  });
});

describe("numbers that must agree", () => {
  const at = Date.parse("2026-07-15T10:00:00+08:00");
  const state = seed(at);

  it("counts late days from the promised date, at any hour", () => {
    for (const hour of ["00", "10", "23"]) {
      const then = Date.parse(`2026-07-15T${hour}:30:00+08:00`);
      const info = account(state, "Mang Tony", then);
      expect(info.overdue).toBe(true);
      expect(info.late).toBe(1);
    }
    expect(account(state, "Aling Nena", at).late).toBe(0);
  });

  it("reports down payments that are already part of the payment types", () => {
    const from = lastDays(at, 30)[0];
    const r = report(state, from, day(at));
    const credit = r.sales.filter((s) => s.customer);
    expect(r.downs).toBe(credit.reduce((sum, s) => sum + s.cash, 0));
    expect(r.methods.Credit).toBe(
      credit.reduce((sum, s) => sum + s.total, 0) - r.downs,
    );
    expect(Object.values(r.methods).reduce((a, b) => a + b, 0)).toBe(r.total);
  });
});
