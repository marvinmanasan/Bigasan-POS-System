import { useState } from "react";
import { Download, Lock, Plus } from "lucide-react";
import Chart from "./Chart";
import type { Form } from "./Forms";
import { day, kg, money, stamp } from "./format";
import { download } from "./csv";
import { locale, t } from "./i18n";
import type { State } from "./ledger";
import {
  dailySales,
  expensesCsv,
  lastDays,
  paymentsCsv,
  report,
  salesCsv,
  stockCsv,
} from "./reports";

const ranges = ["Today", "7 Days", "30 Days", "This Month"] as const;
type Range = (typeof ranges)[number];

export const shortDay = (d: string) =>
  new Date(d + "T00:00:00+08:00").toLocaleDateString(locale(), {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
  });

export default function Reports({
  state,
  now,
  open,
}: {
  state: State;
  now: number;
  open: (form: Form) => void;
}) {
  const [range, setRange] = useState<Range>("7 Days");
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
  const chartDays = days.length > 1 ? days : lastDays(now, 7);
  const bars = dailySales(state, chartDays).map((d) => ({
    key: d.day,
    label: shortDay(d.day),
    value: d.total,
  }));
  const closedToday = state.closings?.find((c) => c.day === today);
  const stamped = today.replace(/-/g, "");
  return (
    <>
      <div className="stock-head">
        <h1>{t("Reports")}</h1>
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
      </div>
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
            money(r.gross),
            r.uncosted
              ? `${r.uncosted} ${t("sales without cost")}`
              : `${r.total ? Math.round((r.gross / r.total) * 100) : 0}% ${t("margin")}`,
          ],
          [
            t("Expenses"),
            money(r.expenses),
            `${r.expenseList.length} ${t("entries")}`,
          ],
          [t("Net Profit"), money(r.net), t("Gross profit minus expenses")],
        ].map(([label, value, detail]) => (
          <div className="metric" key={label}>
            <div>{label}</div>
            <b className={label === t("Net Profit") && r.net < 0 ? "warn" : ""}>
              {value}
            </b>
            <small>{detail}</small>
          </div>
        ))}
      </div>
      <div className="columns">
        <section className="panel pad">
          <div className="section-title flush">
            <h2>{t("Daily Sales")}</h2>
          </div>
          <Chart bars={bars} format={money} title={t("Daily Sales")} />
        </section>
        <section className="panel">
          <div className="section-title">
            <h2>{t("Payments")}</h2>
          </div>
          {(["Cash", "GCash", "Maya", "Credit"] as const).map((m) => (
            <div className="row" key={m}>
              <span className="grow">
                <strong>{t(m)}</strong>
                <small>
                  {m === "Credit"
                    ? t("Added to customer balances")
                    : m === "Cash"
                      ? t("Includes credit down payments")
                      : t("E-wallet")}
                </small>
              </span>
              <b>{money(r.methods[m])}</b>
            </div>
          ))}
          <div className="row">
            <span className="grow">
              <strong>{t("Credit collected")}</strong>
              <small>{t("Installments received")}</small>
            </span>
            <b>{money(r.collections)}</b>
          </div>
          {!!r.discounts && (
            <div className="row">
              <span className="grow">
                <strong>{t("Discounts given")}</strong>
              </span>
              <b>{money(r.discounts)}</b>
            </div>
          )}
        </section>
      </div>
      <div className="columns">
        <section className="panel">
          <div className="section-title">
            <h2>{t("Best Sellers")}</h2>
            <small>
              {kg(r.grams)} {t("sold")}
            </small>
          </div>
          {r.rice.length ? (
            r.rice.map((x, i) => (
              <div className="row" key={x.name}>
                <span className="grow">
                  <strong>
                    {i + 1}. {x.name}
                  </strong>
                  <small>
                    {kg(x.grams)} · {t("Profit")} {money(x.profit)}
                  </small>
                </span>
                <b>{money(x.total)}</b>
              </div>
            ))
          ) : (
            <p className="empty">{t("No sales in this range.")}</p>
          )}
        </section>
        <section className="panel">
          <div className="section-title">
            <h2>{t("Expenses")}</h2>
          </div>
          {r.expenseList.length ? (
            r.expenseList.map((e) => (
              <div className="row" key={e.id}>
                <span className="grow">
                  <strong>{t(e.category)}</strong>
                  <small>
                    {stamp(e.at)}
                    {e.note ? " · " + e.note : ""}
                  </small>
                </span>
                <b>{money(e.amount)}</b>
              </div>
            ))
          ) : (
            <p className="empty">{t("No expenses in this range.")}</p>
          )}
        </section>
      </div>
      <section className="panel mt">
        <div className="section-title">
          <h2>{t("Day Closings")}</h2>
        </div>
        {state.closings?.length ? (
          state.closings.slice(0, 10).map((c) => {
            const diff = c.counted - c.expected;
            return (
              <div className="row" key={c.id}>
                <span className="grow">
                  <strong>{shortDay(c.day)}</strong>
                  <small>
                    {t("Expected")} {money(c.expected)} · {t("Counted")}{" "}
                    {money(c.counted)}
                    {c.note ? " · " + c.note : ""}
                  </small>
                </span>
                <span className={"badge " + (diff ? "red" : "")}>
                  {diff === 0
                    ? t("Balanced")
                    : diff < 0
                      ? `${t("Short")} ${money(-diff)}`
                      : `${t("Over")} ${money(diff)}`}
                </span>
              </div>
            );
          })
        ) : (
          <p className="empty">
            {t("No closings yet. Choose Close Today at the end of the day.")}
          </p>
        )}
      </section>
      <section className="panel settings mt">
        <h2>{t("Export to Excel")}</h2>
        <p>{t("Download CSV files that open in Excel or Google Sheets.")}</p>
        <div className="choices">
          <button
            className="btn secondary"
            onClick={() =>
              download(`sales-${stamped}.csv`, salesCsv(state.sales))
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
            onClick={() => download(`stock-${stamped}.csv`, stockCsv(state))}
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
    </>
  );
}
