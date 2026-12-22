import { useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { salesCount, t, tr } from "./i18n";
import { orderNow, orderSoon, timeLeft } from "./StockMeter";
import { dateFormat, kg, money } from "./format";
import {
  slotHours,
  type busyTimes,
  type BusyCell,
  type report,
  type stockDays,
} from "./reportData";

type Report = ReturnType<typeof report>;

/** One chart panel. The sentence on top says what the picture shows. */
function Insight({
  title,
  finding,
  tone = "",
  children,
}: {
  title: string;
  finding?: string;
  tone?: "" | "warn";
  children: ReactNode;
}) {
  return (
    <section className="panel pad insight">
      <div className="section-title flush">
        <h2>{title}</h2>
      </div>
      {finding && <p className={"finding " + tone}>{finding}</p>}
      {children}
    </section>
  );
}

function PinButton({ unlock }: { unlock: () => void }) {
  return (
    <button type="button" className="link unlock" onClick={unlock}>
      <Lock size={16} aria-hidden="true" /> {t("Show with PIN")}
    </button>
  );
}

/** A name, a bar and a value on one line. The value is always in words. */
function BarRow({
  name,
  detail,
  value,
  share,
  tone = "",
}: {
  name: string;
  detail?: string;
  value: string;
  share: number;
  tone?: "" | "best" | "cost" | "soon" | "now";
}) {
  return (
    <li className={"bar-row " + tone}>
      <span className="bar-name">
        <strong>{name}</strong>
        {detail && <small>{detail}</small>}
      </span>
      <b>{value}</b>
      <span className="bar-track" aria-hidden="true">
        <span style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} />
      </span>
    </li>
  );
}

const payments = ["Cash", "GCash", "Maya", "Credit"] as const;

/** Whole percentages that always add up to 100. */
function percents(values: number[], total: number) {
  const exact = values.map((v) => (v / total) * 100);
  const whole = exact.map(Math.floor);
  const order = exact
    .map((v, i) => ({ i, rest: v - whole[i] }))
    .sort((a, b) => b.rest - a.rest);
  const missing = 100 - whole.reduce((a, b) => a + b, 0);
  for (const { i } of order.slice(0, missing)) whole[i]++;
  return whole;
}

export function PaymentDonut({ r }: { r: Report }) {
  const [picked, setPicked] = useState<(typeof payments)[number] | null>(null);
  const values = payments.map((m) => r.methods[m]);
  const share = r.total ? percents(values, r.total) : values.map(() => 0);
  const top = payments[values.indexOf(Math.max(...values))];
  const shown = picked ?? top;
  const at = payments.indexOf(shown);
  const topShare = share[payments.indexOf(top)];
  let used = 0;
  return (
    <Insight
      title={t("How Customers Paid")}
      finding={
        !r.total
          ? undefined
          : top === "Credit"
            ? tr("{share}% of sales were on credit.", { share: topShare })
            : tr("{share}% of sales were paid with {method}.", {
                share: topShare,
                method: t(top),
              })
      }
    >
      {r.total ? (
        <div className="donut-wrap">
          <div className="donut">
            {/* The radius makes the ring 100 units long, one per percent. */}
            <svg viewBox="0 0 42 42" aria-hidden="true">
              {payments.map((m, i) => {
                const length = (values[i] / r.total) * 100;
                const start = used;
                used += length;
                const gap = length > 1.5 && length < 100 ? 0.6 : 0;
                return (
                  <circle
                    key={m}
                    className={`slice ${m.toLowerCase()}${m === shown ? " on" : ""}`}
                    cx="21"
                    cy="21"
                    r="15.9155"
                    strokeDasharray={`${length - gap} ${100 - length + gap}`}
                    strokeDashoffset={25 - start}
                    onClick={() => setPicked(m)}
                  />
                );
              })}
            </svg>
            <div className="donut-center" aria-live="polite">
              <b>{share[at]}%</b>
              <small>{t(shown)}</small>
            </div>
          </div>
          <div className="donut-keys">
            {payments.map((m, i) => (
              <button
                type="button"
                key={m}
                aria-pressed={m === shown}
                onClick={() => setPicked(m)}
              >
                <span
                  className={"swatch " + m.toLowerCase()}
                  aria-hidden="true"
                />
                <span className="grow">{t(m)}</span>
                <b>{money(values[i])}</b>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="empty">{t("No sales in this range.")}</p>
      )}
      <ul className="paid-facts">
        <li>
          <span>{t("Credit paid back by customers")}</span>
          <b>{money(r.collections)}</b>
        </li>
        {!!r.discounts && (
          <li>
            <span>{t("Discounts given")}</span>
            <b>{money(r.discounts)}</b>
          </li>
        )}
      </ul>
      {!!r.downs && (
        <p className="chart-note">
          {tr(
            "Cash, GCash and Maya include {amount} of down payments on credit.",
            { amount: money(r.downs) },
          )}
        </p>
      )}
    </Insight>
  );
}

export function MoneyLeft({
  r,
  owner,
  unlock,
}: {
  r: Report;
  owner: boolean;
  unlock: () => void;
}) {
  const title = t("Where the Money Went");
  if (!owner)
    return (
      <Insight title={title}>
        <PinButton unlock={unlock} />
      </Insight>
    );
  if (!r.costed)
    return (
      <Insight title={title}>
        <p className="empty">
          {r.sales.length
            ? t("Add the cost of your rice in Stock to see this.")
            : t("No sales in this range.")}
        </p>
      </Insight>
    );
  const riceCost = r.costed - r.gross;
  const most = Math.max(r.costed, riceCost, r.expenses);
  return (
    <Insight
      title={title}
      tone={r.net < 0 ? "warn" : ""}
      finding={
        r.net < 0
          ? tr("You spent {amount} more than you sold.", {
              amount: money(-r.net),
            })
          : tr("From every ₱100 you sell, you keep {amount}.", {
              amount: money(Math.round((r.net / r.costed) * 10_000)),
            })
      }
    >
      <ul className="bar-rows spread">
        <BarRow
          name={t("Sales")}
          value={money(r.costed)}
          share={r.costed / most}
        />
        <BarRow
          name={t("Cost of the rice sold")}
          value={"− " + money(riceCost)}
          share={riceCost / most}
          tone="cost"
        />
        <BarRow
          name={t("Expenses")}
          value={"− " + money(r.expenses)}
          share={r.expenses / most}
          tone="cost"
        />
        <BarRow
          name={t("Left for you")}
          value={"= " + money(r.net)}
          share={r.net / most}
          tone="best"
        />
      </ul>
      {!!r.uncosted && (
        <p className="chart-note">
          {tr("{n} sales are not counted because their rice has no cost.", {
            n: r.uncosted,
          })}
        </p>
      )}
    </Insight>
  );
}

export function BestSellers({
  r,
  owner,
  unlock,
}: {
  r: Report;
  owner: boolean;
  unlock: () => void;
}) {
  const [by, setBy] = useState<"Profit" | "Sales">("Sales");
  const profit = owner && by === "Profit";
  const known = r.rice.filter((x) => !x.uncosted);
  const rows = profit
    ? [
        ...known.sort((a, b) => b.profit - a.profit),
        ...r.rice.filter((x) => x.uncosted),
      ]
    : r.rice;
  const value = (x: (typeof rows)[number]) => (profit ? x.profit : x.total);
  const first = rows[0];
  const most = Math.max(1, ...rows.map(value));
  return (
    <Insight
      title={t("Best Sellers")}
      finding={
        !first || (profit && (first.uncosted || first.profit <= 0))
          ? undefined
          : tr(
              profit
                ? "{name} earns you the most."
                : "{name} brings in the most sales.",
              { name: first.name },
            )
      }
    >
      {owner ? (
        <div
          className="stock-tabs rank-by"
          role="group"
          aria-label={t("Rank by")}
        >
          {(["Sales", "Profit"] as const).map((option) => (
            <button
              key={option}
              aria-pressed={by === option}
              onClick={() => setBy(option)}
            >
              {t(option)}
            </button>
          ))}
        </div>
      ) : (
        <PinButton unlock={unlock} />
      )}
      {rows.length ? (
        <ol className="bar-rows">
          {rows.map((x, i) => {
            const unknown = profit && x.uncosted;
            return (
              <BarRow
                key={x.id}
                name={`${i + 1}. ${x.name}`}
                detail={`${kg(x.grams)} ${t("sold")}`}
                value={unknown ? t("No cost yet") : money(value(x))}
                share={unknown ? 0 : value(x) / most}
                tone={i === 0 && !unknown ? "best" : ""}
              />
            );
          })}
        </ol>
      ) : (
        <p className="empty">{t("No sales in this range.")}</p>
      )}
    </Insight>
  );
}

const weekdayNames = {
  short: dateFormat({ weekday: "short", timeZone: "UTC" }),
  long: dateFormat({ weekday: "long", timeZone: "UTC" }),
};
const weekdayName = (weekday: number, style: "short" | "long") =>
  // 5 January 2026 was a Monday.
  weekdayNames[style](Date.UTC(2026, 0, 5 + weekday));

function slotName(hour: number) {
  const clock = (h: number) => h % 12 || 12;
  const half = (h: number) => (h % 24 < 12 ? "AM" : "PM");
  const end = hour + slotHours;
  return half(hour) === half(end)
    ? `${clock(hour)}–${clock(end)} ${half(end)}`
    : `${clock(hour)} ${half(hour)}–${clock(end)} ${half(end)}`;
}

export function BusyTimes({ data }: { data: ReturnType<typeof busyTimes> }) {
  const [picked, setPicked] = useState<BusyCell | null>(null);
  const title = t("Busy Times");
  if (!data)
    return (
      <Insight title={title}>
        <p className="empty">{t("Shows after two weeks of sales.")}</p>
      </Insight>
    );
  const same = (a: BusyCell, b: BusyCell | null) =>
    a.weekday === b?.weekday && a.hour === b.hour;
  // Totals change while the page is open, so read the chosen box again.
  const chosen = data.rows.flat().find((c) => same(c, picked)) ?? data.top;
  const place = (c: BusyCell) => ({
    day: weekdayName(c.weekday, "long"),
    time: slotName(c.hour),
  });
  return (
    <Insight
      title={title}
      finding={tr("Busiest: {day}, {time}.", place(data.top))}
    >
      <ul className="heat-key" aria-hidden="true">
        {(["busy", "normal", "quiet"] as const).map((level) => (
          <li key={level}>
            <span className={"swatch heat-" + level} />
            {t(
              level === "busy"
                ? "Busy"
                : level === "normal"
                  ? "Normal"
                  : "Quiet",
            )}
          </li>
        ))}
      </ul>
      <table className="heat">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            <td />
            {data.hours.map((hour) => (
              <th scope="col" key={hour}>
                {slotName(hour)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row[0].weekday}>
              <th scope="row">{weekdayName(row[0].weekday, "short")}</th>
              {row.map((c) => (
                <td key={c.hour}>
                  <button
                    type="button"
                    className={"heat-" + c.level}
                    aria-pressed={same(c, chosen)}
                    aria-label={`${place(c).day}, ${place(c).time}: ${salesCount(c.count)}`}
                    onClick={() => setPicked(c)}
                  >
                    {c.count}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="chart-note" aria-live="polite">
        {tr("{day}, {time}: {sales} in the last {weeks} weeks.", {
          ...place(chosen),
          sales: salesCount(chosen.count),
          weeks: data.weeks,
        })}
      </p>
    </Insight>
  );
}

export function StockLeft({ data }: { data: ReturnType<typeof stockDays> }) {
  const title = t("How Long Stock Lasts");
  if (!data)
    return (
      <Insight title={title}>
        <p className="empty">{t("Shows after two weeks of sales.")}</p>
      </Insight>
    );
  const first = data.find((x) => x.left !== null);
  const urgent = !!first && orderSoon(first.left!);
  return (
    <Insight
      title={title}
      tone={urgent ? "warn" : ""}
      finding={
        !first
          ? undefined
          : first.left === 0
            ? tr("{name} is out of stock.", { name: first.name })
            : urgent
              ? tr("{name} runs out first, in {time}.", {
                  name: first.name,
                  time: timeLeft(first.left!),
                })
              : t("No rice runs out this week.")
      }
    >
      <ul className="bar-rows">
        {data.map((x) => {
          const now = x.left !== null && orderNow(x.left);
          const soon = x.left !== null && orderSoon(x.left);
          return (
            <BarRow
              key={x.id}
              name={x.name}
              detail={
                kg(x.stock) +
                (now
                  ? " · " + t("Order now")
                  : soon
                    ? " · " + t("Order soon")
                    : "")
              }
              value={
                x.left === null
                  ? t("No recent sales")
                  : x.left === 0
                    ? t("Out of stock")
                    : timeLeft(x.left)
              }
              // A full bar is a month or more.
              share={x.left === null ? 0 : x.left / 30}
              tone={now ? "now" : soon ? "soon" : ""}
            />
          );
        })}
      </ul>
      <p className="chart-note">
        {t("Based on how fast each rice sold in the last 4 weeks.")}
      </p>
    </Insight>
  );
}
