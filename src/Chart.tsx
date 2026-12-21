import { useState } from "react";

export type Bar = { key: string; label: string; value: number; note?: string };

/** One-series bar chart. Bars show sales per day; hover or focus shows the value. */
export default function Chart({
  bars,
  format,
  title,
}: {
  bars: Bar[];
  format: (value: number) => string;
  title: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const shown = bars.find((b) => b.key === active) ?? bars.at(-1);
  const dense = bars.length > 10;
  return (
    <figure className="chart" aria-label={title}>
      <figcaption className="chart-readout" aria-live="polite">
        {shown && (
          <>
            <b>{format(shown.value)}</b>
            <small>
              {shown.label}
              {shown.note ? " · " + shown.note : ""}
            </small>
          </>
        )}
      </figcaption>
      <div className="chart-plot" onMouseLeave={() => setActive(null)}>
        {bars.map((b, i) => (
          <button
            type="button"
            key={b.key}
            className={"chart-col" + (b.key === shown?.key ? " on" : "")}
            aria-label={`${b.label}: ${format(b.value)}`}
            onMouseEnter={() => setActive(b.key)}
            onFocus={() => setActive(b.key)}
            onClick={() => setActive(b.key)}
          >
            <span
              className="chart-bar"
              style={{
                height: `${Math.max(b.value ? 3 : 0, (b.value / max) * 100)}%`,
              }}
            />
            <small
              className="chart-label"
              aria-hidden="true"
              style={{
                visibility:
                  !dense || i % 5 === 0 || i === bars.length - 1
                    ? "visible"
                    : "hidden",
              }}
            >
              {(() => {
                // "Dec 15": on narrow screens only the day number shows.
                const [month, date] = b.label.split(" ");
                return date ? (
                  <>
                    <span className="chart-month">{month} </span>
                    {date}
                  </>
                ) : (
                  month
                );
              })()}
            </small>
          </button>
        ))}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {bars.map((b) => (
            <tr key={b.key}>
              <th scope="row">{b.label}</th>
              <td>{format(b.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
