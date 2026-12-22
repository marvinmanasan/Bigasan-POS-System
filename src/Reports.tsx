import { useMemo, useState } from "react";
import { Download, Lock, Plus, WandSparkles } from "lucide-react";
import Chart from "./Chart";
import {
  BestSellers,
  BusyTimes,
  MoneyLeft,
  PaymentDonut,
  StockLeft,
} from "./Insights";
import type { Form } from "./Forms";
import { hasSamples, sampleReports } from "./demoData";
import { day, money, stamp } from "./format";
import { download } from "./csv";
import { locale, t, tr } from "./i18n";
import type { Action, State } from "./ledger";
import {
  busyTimes,
  compareSales,
  dailySales,
  earlierDays,
  expensesCsv,
  lastDays,
  paymentsCsv,
  report,
  salesCsv,
  stockCsv,
  stockDays,
} from "./reportData";

const ranges = ["Today", "7 Days", "30 Days", "This Month"] as const;
type Range = (typeof ranges)[number];

/** What each range is compared with, in words. */
const earlierText: Record<Range, string> = {
  Today: "yesterday at this time",
  "7 Days": "the 7 days before",
  "30 Days": "the 30 days before",
  "This Month": "the same days last month",
};

export const shortDay = (d: string) =>
  new Date(d + "T00:00:00+08:00").toLocaleDateString(locale(), {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
  });

export default function Reports({
  state: saved,
  now,
  open,
  owner: unlocked,
  guard,
  cancelEntry,
}: {
  state: State;
  now: number;
  open: (form: Form) => void;
  /** False while the owner PIN is on and locked: profit stays hidden. */
  owner: boolean;
  guard: (then: () => void) => void;
  cancelEntry: (action: Action, text: string) => void;
}) {
  const [range, setRange] = useState<Range>("7 Days");
  // Sample records stand in for the saved ones on this screen only, so
  // looking at them can never change or replace what the shop has saved.
  const [sample, setSample] = useState<State | null>(null);
  const state = sample ?? saved;
  const owner = unlocked || !!sample;
  const today = day(now);
  const days =
    range === "Today"
      ? [today]
      : range === "7 Days"
        ? lastDays(now, 7)
        : range === "30 Days"
          ? lastDays(now, 30)
          : lastDays(now, Number(today.slice(8))).filter(
              (d) => d.slice(0, 7) === today.slice(0, 7),
            );
  const from = days[0];
  const r = report(state, from, today);
  const month = range === "This Month";
  const compared = compareSales(state, days, earlierDays(days, month), now);
  const chartDays = days.length > 1 ? days : lastDays(now, 7);
  // Earlier bars stand beside the new ones while there is room for both.
  const chartBefore = earlierDays(chartDays, month && days.length > 1);
  const paired =
    chartDays.length <= 10 &&
    !!compareSales(state, chartDays, chartBefore, now);
  const earlier = paired ? dailySales(state, chartBefore) : [];
  const bars = dailySales(state, chartDays).map((d, i) => ({
    key: d.day,
    label: d.day === today ? t("Today") : shortDay(d.day),
    value: d.total,
    ...(earlier[i]
      ? {
          before: earlier[i].total,
          note: `${shortDay(earlier[i].day)}: ${money(earlier[i].total)}`,
        }
      : {}),
  }));
  const busy = useMemo(() => busyTimes(state, now), [state, now]);
  const lasting = useMemo(() => stockDays(state, now), [state, now]);
  const unlock = () => guard(() => {});
  const closedToday = state.closings?.find(
    (c) => c.day === today && !c.voidedAt,
  );
  // A shop with weeks of its own sales has no use for samples.
  const offer = !sample && (hasSamples(saved) || !busy);
  const stamped = today.replace(/-/g, "");
  return (
    <>
      <div className="stock-head">
        <h1>{t("Reports")}</h1>
        {!sample && (
          <div className="choices">
            <button
              className="btn secondary"
              onClick={() => open({ kind: "expense", id: "" })}
            >
              <Plus size={19} />
              {t("Add Expense")}
            </button>
            <button
              className="btn primary"
              onClick={() => open({ kind: "close", id: "" })}
            >
              <Lock size={18} />
              {closedToday ? t("Close Again") : t("Close Today")}
            </button>
          </div>
        )}
      </div>
      {(sample || offer) && (
        <div className="demo-fill mt">
          <button
            type="button"
            onClick={() => setSample(sample ? null : sampleReports(now))}
          >
            {!sample && <WandSparkles size={18} aria-hidden="true" />}
            {sample ? t("Show Saved Records") : t("Fill Demo Data")}
          </button>
          <span aria-live="polite">
            {sample &&
              t("These are sample numbers. The saved records are not changed.")}
          </span>
        </div>
      )}
      <div
        className="stock-tabs mt"
        role="group"
        aria-label={t("Report range")}
      >
        {ranges.map((option) => (
          <button
            key={option}
            aria-pressed={range === option}
            onClick={() => setRange(option)}
          >
            {t(option)}
          </button>
        ))}
      </div>
      <div className="stats panel mt">
        {[
          [t("Sales"), money(r.total), `${r.sales.length} ${t("sales")}`],
          [
            t("Gross Profit"),
            owner ? money(r.gross) : "",
            !owner
              ? ""
              : r.uncosted
                ? `${r.uncosted} ${t("sales without cost")}`
                : `${r.total ? Math.round((r.gross / r.total) * 100) : 0}% ${t("margin")}`,
          ],
          [
            t("Expenses"),
            money(r.expenses),
            `${r.expenseCount} ${t("entries")}`,
          ],
          [
            t("Net Profit"),
            owner ? money(r.net) : "",
            owner ? t("Gross profit minus expenses") : "",
          ],
        ].map(([label, value, detail]) => (
          <div className="metric" key={label}>
            <div>{label}</div>
            {value ? (
              <>
                <b
                  className={
                    label === t("Net Profit") && r.net < 0 ? "warn" : ""
                  }
                >
                  {value}
                </b>
                <small>{detail}</small>
              </>
            ) : (
              <button
                type="button"
                className="link unlock"
                onClick={() => guard(() => {})}
              >
                <Lock size={16} aria-hidden="true" /> {t("Show with PIN")}
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="columns even">
        <section className="panel pad">
          <div className="section-title flush">
            <h2>{t("Daily Sales")}</h2>
          </div>
          {compared && (
            <p className={"finding " + (compared.change < 0 ? "warn" : "")}>
              {compared.change
                ? tr(
                    compared.change > 0
                      ? "{amount} more than {period}."
                      : "{amount} less than {period}.",
                    {
                      amount: money(Math.abs(compared.change)),
                      period: t(earlierText[range]),
                    },
                  )
                : tr("Same as {period}.", { period: t(earlierText[range]) })}
            </p>
          )}
          <Chart bars={bars} format={money} title={t("Daily Sales")} />
        </section>
        <PaymentDonut r={r} />
      </div>
      <div className="columns even">
        <MoneyLeft r={r} owner={owner} unlock={unlock} />
        <BestSellers r={r} owner={owner} unlock={unlock} />
      </div>
      <div className="columns even">
        <BusyTimes data={busy} />
        <StockLeft data={lasting} />
      </div>
      <div className="columns even">
        <section className="panel">
          <div className="section-title">
            <h2>{t("Expenses")}</h2>
          </div>
          {r.expenseList.length ? (
            r.expenseList.map((e) => (
              <div className={"row" + (e.voidedAt ? " off" : "")} key={e.id}>
                <span className="grow">
                  <strong>{t(e.category)}</strong>
                  <small>
                    {stamp(e.at)}
                    {e.note ? " · " + e.note : ""}
                  </small>
                </span>
                <b>{money(e.amount)}</b>
                {e.voidedAt ? (
                  <span className="badge red">{t("Cancelled")}</span>
                ) : sample ? null : (
                  <button
                    type="button"
                    className="link small"
                    aria-label={tr("Cancel {entry}", {
                      entry: `${t(e.category)} ${money(e.amount)}`,
                    })}
                    onClick={() =>
                      cancelEntry(
                        { type: "voidExpense", id: e.id },
                        `${t(e.category)} · ${money(e.amount)}`,
                      )
                    }
                  >
                    {t("Cancel")}
                  </button>
                )}
              </div>
            ))
          ) : (
            <p className="empty">{t("No expenses in this range.")}</p>
          )}
        </section>
        <section className="panel">
          <div className="section-title">
            <h2>{t("Day Closings")}</h2>
          </div>
          {state.closings?.length ? (
            state.closings.slice(0, 10).map((c) => {
              const diff = c.counted - c.expected;
              return (
                <div className={"row" + (c.voidedAt ? " off" : "")} key={c.id}>
                  <span className="grow">
                    <strong>{shortDay(c.day)}</strong>
                    <small>
                      {t("Expected")} {money(c.expected)} · {t("Counted")}{" "}
                      {money(c.counted)}
                      {c.note ? " · " + c.note : ""}
                    </small>
                  </span>
                  <span
                    className={"badge " + (diff || c.voidedAt ? "red" : "")}
                  >
                    {c.voidedAt
                      ? t("Cancelled")
                      : diff === 0
                        ? t("Balanced")
                        : diff < 0
                          ? `${t("Short")} ${money(-diff)}`
                          : `${t("Over")} ${money(diff)}`}
                  </span>
                  {!c.voidedAt && !sample && (
                    <button
                      type="button"
                      className="link small"
                      aria-label={tr("Cancel {entry}", {
                        entry: `${t("Closing")} ${shortDay(c.day)}`,
                      })}
                      onClick={() =>
                        cancelEntry(
                          { type: "voidClosing", id: c.id },
                          `${t("Closing")} · ${shortDay(c.day)} · ${money(c.counted)}`,
                        )
                      }
                    >
                      {t("Cancel")}
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <p className="empty">
              {t("No closings yet. Choose Close Today at the end of the day.")}
            </p>
          )}
        </section>
      </div>
      {!sample && (
        <section className="panel settings mt">
          <h2>{t("Export to Excel")}</h2>
          <p>{t("Download CSV files that open in Excel or Google Sheets.")}</p>
          <div className="choices">
            <button
              className="btn secondary"
              onClick={() =>
                guard(() =>
                  download(`sales-${stamped}.csv`, salesCsv(state.sales, true)),
                )
              }
            >
              <Download size={18} />
              {t("Sales")}
            </button>
            <button
              className="btn secondary"
              onClick={() =>
                download(`payments-${stamped}.csv`, paymentsCsv(state))
              }
            >
              <Download size={18} />
              {t("Payments")}
            </button>
            <button
              className="btn secondary"
              onClick={() =>
                guard(() => download(`stock-${stamped}.csv`, stockCsv(state)))
              }
            >
              <Download size={18} />
              {t("Stock")}
            </button>
            <button
              className="btn secondary"
              onClick={() =>
                download(`expenses-${stamped}.csv`, expensesCsv(state))
              }
            >
              <Download size={18} />
              {t("Expenses")}
            </button>
          </div>
        </section>
      )}
    </>
  );
}
