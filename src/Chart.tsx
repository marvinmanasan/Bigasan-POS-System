import { useState } from "react";
import { t } from "./i18n";

export type Bar = {
  key: string;
  label: string;
  value: number;
  /** The same day in the earlier period, drawn as a grey bar beside it. */
  before?: number;
  note?: string;
};

/** Bar chart of sales per day. Hover, focus or tap shows the value. */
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
  const max = Math.max(1, ...bars.map((b) => Math.max(b.value, b.before ?? 0)));
  const height = (value: number) =>
    `${Math.max(value ? 3 : 0, (value / max) * 100)}%`;
  const paired = bars.some((b) => b.before !== undefined);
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
      {paired && (
        <ul className="heat-key" aria-hidden="true">
          <li>
            <span className="swatch now" />
            {t("Now")}
          </li>
          <li>
            <span className="swatch before" />
            {t("Before")}
          </li>
        </ul>
      )}
      <div className="chart-plot" onMouseLeave={() => setActive(null)}>
        {bars.map((b, i) => (
          <button
            type="button"
            key={b.key}
            className={"chart-col" + (b.key === shown?.key ? " on" : "")}
            aria-label={
              `${b.label}: ${format(b.value)}` + (b.note ? `. ${b.note}` : "")
            }
            onMouseEnter={() => setActive(b.key)}
            onFocus={() => setActive(b.key)}
            onClick={() => setActive(b.key)}
          >
            <span className="chart-pair">
              {b.before !== undefined && (
                <span
                  className="chart-bar before"
                  style={{ height: height(b.before) }}
                />
              )}
              <span className="chart-bar" style={{ height: height(b.value) }} />
            </span>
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
              {b.note && <td>{b.note}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
