import { roundPesos } from "./format";
import { tr } from "./i18n";
import type { SalesBar } from "./salesBars";

/**
 * Sales per day, or per few days. Every bar has its amount on top and its
 * date below, so the chart needs no legend and no tapping.
 */
export default function Chart({
  bars,
  title,
}: {
  bars: SalesBar[];
  title: string;
}) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  const size = bars[0]?.days ?? 1;
  return (
    <figure className="chart">
      <ol className="chart-plot" aria-label={title}>
        {bars.map((b) => (
          <li key={b.key} className={"chart-col" + (b.today ? " on" : "")}>
            <span className="chart-space">
              <b>
                <span className="amount-full">{roundPesos(b.value)}</span>
                <span className="amount-short" aria-hidden="true">
                  {roundPesos(b.value, true)}
                </span>
              </b>
              <span
                className="chart-bar"
                style={{
                  // The amount keeps its own room above the tallest bar.
                  height: `calc((100% - 1.6rem) * ${b.value / max})`,
                  minHeight: b.value ? 4 : 0,
                }}
              />
            </span>
            <span className="chart-label">
              <strong>{b.label}</strong>
              <small>{b.detail}</small>
            </span>
          </li>
        ))}
      </ol>
      {size > 1 && (
        <figcaption className="chart-note">
          {bars.at(-1)!.days < size
            ? tr("Each bar adds up {n} days. The last bar is not full yet.", {
                n: size,
              })
            : tr("Each bar adds up {n} days.", { n: size })}
        </figcaption>
      )}
    </figure>
  );
}
