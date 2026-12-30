import { useMemo, useState } from "react";
import { Download, Lock, Plus, WandSparkles } from "lucide-react";
import Chart from "./Chart";
import { bestDay, longDay, salesBars, shortDay } from "./salesBars";
import {
  BestSellers,
  BusyTimes,
  MoneyLeft,
  PaymentDonut,
  StockLeft,
} from "./Insights";
import type { Form } from "./Forms";
import { hasSamples, sampleReports } from "./demoData";
import { isDemo } from "./mode";
import { day, money, stamp } from "./format";
import { download } from "./csv";
import { salesCount, t, tr } from "./i18n";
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

/** Names of the two totals that are compared. */
const totals: Record<Range, [string, string]> = {
  Today: ["Today so far", "Yesterday, up to this time"],
  "7 Days": ["These 7 days", "The 7 days before"],
  "30 Days": ["These 30 days", "The 30 days before"],
  "This Month": ["This month so far", "Same days last month"],
};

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
  const r = useMemo(() => report(state, from, today), [state, from, today]);
  const month = range === "This Month";
  const before = earlierDays(days, month);
  const compared = compareSales(state, days, before, now);
  // One day alone makes no chart, so Today shows its week.
  const chartSales = dailySales(
    state,
    range === "Today" ? lastDays(now, 7) : days,
  );
  const chartTitle = t(range === "Today" ? "Last 7 Days" : "Daily Sales");
  const best = bestDay(chartSales);
  const busy = useMemo(() => busyTimes(state, now), [state, now]);
  const lasting = useMemo(() => stockDays(state, now), [state, now]);
  const unlock = () => guard(() => {});
  const closedToday = state.closings?.find(
    (c) => c.day === today && !c.voidedAt,
  );
  // A shop with weeks of its own sales has no use for samples.
  const offer = isDemo && !sample && (hasSamples(saved) || !busy);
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
          [t("Sales"), money(r.total), salesCount(r.sales.length)],
          [
            t("Profit on Rice"),
            owner ? money(r.gross) : "",
            !owner
              ? ""
              : r.uncosted
                ? `${r.uncosted} ${t("sales without cost")}`
                : t("Sales minus the cost of the rice"),
          ],
          [
            t("Expenses"),
            money(r.expenses),
            tr(r.expenseCount === 1 ? "{n} expense" : "{n} expenses", {
              n: r.expenseCount,
            }),
          ],
          [
            t("Left for You"),
            owner ? money(r.net) : "",
            owner ? t("Profit on rice minus expenses") : "",
          ],
        ].map(([label, value, detail]) => (
          <div className="metric" key={label}>
            <div>{label}</div>
            {value ? (
              <>
                <b
                  className={
                    label === t("Left for You") && r.net < 0 ? "warn" : ""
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
            <h2>{chartTitle}</h2>
          </div>
          {best ? (
            <>
              <p className="finding">
                {tr("Best day: {day}, with {amount}.", {
                  day: longDay(best.day),
                  amount: money(best.total),
                })}
              </p>
              <Chart bars={salesBars(chartSales, today)} title={chartTitle} />
            </>
          ) : (
            <p className="empty">{t("No sales in this range.")}</p>
          )}
          {compared && (
            <>
              <ul className="totals">
                <li>
                  <span>{t(totals[range][0])}</span>
                  <b>{money(compared.total)}</b>
                </li>
                <li>
                  <span>{t(totals[range][1])}</span>
                  <b>{money(compared.previous)}</b>
                </li>
                <li className={compared.change < 0 ? "less" : "more"}>
                  <strong>
                    {compared.change > 0
                      ? t("You sold more by")
                      : compared.change < 0
                        ? t("You sold less by")
                        : t("Difference")}
                  </strong>
                  <b>{money(Math.abs(compared.change))}</b>
                </li>
              </ul>
              {range !== "Today" && before.length === days.length && (
                <p className="chart-note">
                  {t(
                    "Today is not over, so both totals stop at the same time of day.",
                  )}
                </p>
              )}
            </>
          )}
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
