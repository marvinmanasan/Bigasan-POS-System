import { useMemo, useRef } from "react";
import {
  Banknote,
  Ban,
  ChevronRight,
  Download,
  NotebookPen,
  ReceiptText,
  Search,
  Smartphone,
  X,
} from "lucide-react";
import { download } from "./csv";
import { dateFormat, day, kg, money } from "./format";
import {
  byDay,
  dayRange,
  payFilters,
  periods,
  viewSales,
  type HistoryView,
  type Period,
} from "./historyView";
import { t, tr, salesCount } from "./i18n";
import type { Sale, State } from "./ledger";
import { paidBy } from "./Receipt";
import { lastDays, salesCsv } from "./reportData";
import { pageSize } from "./summary";

const payIcons = {
  All: ReceiptText,
  Cash: Banknote,
  GCash: Smartphone,
  Maya: Smartphone,
  Credit: NotebookPen,
  Cancelled: Ban,
};

const time = dateFormat({ hour: "numeric", minute: "2-digit" });

const dayStyle = { month: "short", day: "numeric" } as const;
const dayNames = {
  long: dateFormat({ weekday: "long", ...dayStyle }),
  short: dateFormat({ weekday: "short", ...dayStyle }),
};
const dayNamesWithYear = {
  long: dateFormat({ weekday: "long", ...dayStyle, year: "numeric" }),
  short: dateFormat({ weekday: "short", ...dayStyle, year: "numeric" }),
};

const fullDay = (d: string, today: string, weekday: "long" | "short") =>
  // The year matters only when it is not this one.
  (d.slice(0, 4) === today.slice(0, 4) ? dayNames : dayNamesWithYear)[weekday](
    new Date(d + "T00:00:00+08:00"),
  );

function SaleRow({ sale: s, open }: { sale: Sale; open: () => void }) {
  const paid = s.voided ? "Cancelled" : paidBy(s);
  const Icon = payIcons[paid];
  const more = s.lines.length - 2;
  const notes = [
    s.customer,
    s.wholesale && t("Wholesale"),
    !!s.discount && tr("{amount} discount", { amount: money(s.discount) }),
  ].filter(Boolean);
  return (
    <button
      className={"row sale-row" + (s.voided ? " off" : "")}
      onClick={open}
    >
      <span className="sale-time">{time(s.at)}</span>
      <span className="sale-rice">
        {s.lines.slice(0, 2).map((l, i) => (
          <span key={i}>
            <strong>{l.name}</strong> {kg(l.grams)}
          </span>
        ))}
        {more > 0 && <span>{tr("+{n} more", { n: more })}</span>}
      </span>
      {notes.length > 0 && (
        <small className="sale-notes">{notes.join(" · ")}</small>
      )}
      <span
        className={
          "badge " +
          {
            Cancelled: "red",
            Credit: "gold",
            GCash: "blue",
            Maya: "blue",
            Cash: "",
          }[paid]
        }
      >
        <Icon size={15} aria-hidden="true" />
        {t(paid)}
      </span>
      <b className="price">{money(s.total)}</b>
      <ChevronRight size={20} aria-hidden="true" />
    </button>
  );
}

export default function SalesHistory({
  state,
  now,
  owner,
  view,
  change,
  open,
  sell,
}: {
  state: State;
  now: number;
  owner: boolean;
  view: HistoryView;
  change: (view: HistoryView) => void;
  open: (sale: Sale) => void;
  sell: () => void;
}) {
  const results = useRef<HTMLDivElement>(null);
  const today = day(now);
  const yesterday = lastDays(now, 2)[0];
  const { list, totals } = useMemo(
    () => viewSales(state.sales, view, now),
    [state.sales, view, now],
  );
  const pages = Math.max(1, Math.ceil(list.length / pageSize));
  const page = Math.min(view.page, pages - 1);
  const groups = byDay(list, page * pageSize, pageSize);
  const filtered = !!view.query.trim() || view.paid !== "All";
  // A search that finds nothing leaves no amounts to show.
  const hasSales = totals.All.count + totals.Cancelled.count > 0;
  const cancelled = view.paid === "All" ? totals.Cancelled.count : 0;

  // Any new choice starts again from the newest sale.
  const set = (next: Partial<HistoryView>) =>
    change({ ...view, page: 0, ...next });
  function pick(period: Period) {
    if (period !== "Choose Dates") return set({ period });
    // Start from the days already on screen.
    const [from, to] = dayRange(view, now);
    set({ period, from, to });
  }
  function turn(next: number) {
    change({ ...view, page: next });
    results.current?.scrollIntoView({ block: "start" });
  }

  return (
    <>
      <h1>{t("Sales History")}</h1>
      <p className="sub history-guide">
        {t("Tap a sale to see its receipt, print it again or cancel it.")}
      </p>
      <div className="history-tools">
        <div
          className="stock-tabs history-tabs"
          role="group"
          aria-label={t("Which days")}
        >
          {periods.map((period) => (
            <button
              key={period}
              aria-pressed={view.period === period}
              onClick={() => pick(period)}
            >
              {t(period)}
            </button>
          ))}
        </div>
        <div className="stock-search history-search">
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            aria-label={t("Search sales")}
            placeholder={t("Customer, rice or receipt no.")}
            value={view.query}
            onChange={(e) => set({ query: e.target.value })}
          />
          {view.query && (
            <button
              type="button"
              aria-label={t("Clear search")}
              onClick={() => set({ query: "" })}
            >
              <X size={19} />
            </button>
          )}
        </div>
      </div>
      {view.period === "Choose Dates" && (
        <div className="history-dates">
          <label>
            {t("From")}
            <input
              type="date"
              value={view.from}
              max={view.to || today}
              onChange={(e) => set({ from: e.target.value })}
            />
          </label>
          <label>
            {t("To")}
            <input
              type="date"
              value={view.to}
              min={view.from}
              max={today}
              onChange={(e) => set({ to: e.target.value })}
            />
          </label>
        </div>
      )}
      {hasSales && (
        <div
          className="panel history-pay"
          role="group"
          aria-label={t("Show by payment")}
        >
          {payFilters.map((name) => {
            const Icon = payIcons[name];
            const { count, total } = totals[name];
            return (
              <button
                key={name}
                aria-pressed={view.paid === name}
                disabled={!count && name !== "All" && view.paid !== name}
                onClick={() => set({ paid: name })}
              >
                <span>
                  <Icon size={18} aria-hidden="true" />
                  {t(name === "All" ? "Total" : name)}
                </span>
                <b>{money(total)}</b>
                <small>
                  {name === "Cancelled" && count
                    ? tr("{n} not counted", { n: count })
                    : salesCount(count)}
                </small>
              </button>
            );
          })}
        </div>
      )}
      {list.length > 0 && (
        <div className="history-results" ref={results}>
          <p className="sub" role="status">
            {list.length.toLocaleString("en-PH")}{" "}
            {t(list.length === 1 ? "receipt" : "receipts")}
            {cancelled > 0 &&
              ` · ${tr("{n} cancelled, not counted", { n: cancelled })}`}
            {list.length > 1 && ` · ${t("newest first")}`}
          </p>
          {filtered && (
            <button
              className="btn secondary"
              onClick={() => set({ query: "", paid: "All" })}
            >
              <X size={18} />
              {t("Clear filters")}
            </button>
          )}
          <button
            className="btn secondary"
            aria-label={t("Export to Excel")}
            onClick={() =>
              download(
                `sales-${today.replace(/-/g, "")}.csv`,
                salesCsv(list, owner),
              )
            }
          >
            <Download size={18} />
            <span className="export-long">{t("Export to Excel")}</span>
            <span className="export-short">Excel</span>
          </button>
        </div>
      )}
      {groups.map((group) => (
        <section className="history-day" key={group.day}>
          <div className="history-day-head">
            <h2>
              {group.day === today || group.day === yesterday ? (
                <>
                  {t(group.day === today ? "Today" : "Yesterday")}{" "}
                  <span>{fullDay(group.day, today, "short")}</span>
                </>
              ) : (
                fullDay(group.day, today, "long")
              )}
            </h2>
            {group.count > 0 && (
              <p>
                {salesCount(group.count)} <b>{money(group.total)}</b>
              </p>
            )}
          </div>
          <div className="panel">
            {group.sales.map((s) => (
              <SaleRow key={s.id} sale={s} open={() => open(s)} />
            ))}
          </div>
        </section>
      ))}
      {!list.length && (
        <section className="panel history-empty" role="status">
          {!state.sales.length ? (
            <>
              <h2>{t("No sales yet")}</h2>
              <p>{t("Every sale you complete is listed here.")}</p>
              <button className="btn primary" onClick={sell}>
                {t("Sell Rice")}
              </button>
            </>
          ) : filtered ? (
            <>
              <h2>{t("No sales match")}</h2>
              <p>
                {t(
                  view.period === "All Sales"
                    ? "Check the spelling, or clear the filters to see every sale."
                    : "The sale may be on another day. Look in all sales, or clear the filters.",
                )}
              </p>
              <div className="choices">
                {view.period !== "All Sales" && (
                  <button
                    className="btn primary"
                    onClick={() => set({ period: "All Sales" })}
                  >
                    <Search size={18} />
                    {t("Look in All Sales")}
                  </button>
                )}
                <button
                  className="btn secondary"
                  onClick={() => set({ query: "", paid: "All" })}
                >
                  {t("Clear filters")}
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>
                {t(
                  view.period === "Today"
                    ? "No sales today yet"
                    : "No sales on these days",
                )}
              </h2>
              <p>{t("Older receipts are still saved.")}</p>
              <button
                className="btn primary"
                onClick={() => set({ period: "All Sales" })}
              >
                {t("See All Sales")}
              </button>
            </>
          )}
        </section>
      )}
      {pages > 1 && (
        <div className="choices history-pages">
          <button
            className="btn secondary"
            disabled={page === 0}
            onClick={() => turn(page - 1)}
          >
            {t("Previous")}
          </button>
          <span>{tr("{page} of {pages}", { page: page + 1, pages })}</span>
          <button
            className="btn secondary"
            disabled={page + 1 >= pages}
            onClick={() => turn(page + 1)}
          >
            {t("Next")}
          </button>
        </div>
      )}
    </>
  );
}
