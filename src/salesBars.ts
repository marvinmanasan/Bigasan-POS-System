import { locale, t, tr } from "./i18n";

export type SalesBar = {
  key: string;
  label: string;
  detail: string;
  value: number;
  /** Days this bar adds up. */
  days: number;
  /** This bar includes today. */
  today: boolean;
};

const dateText = (d: string, options: Intl.DateTimeFormatOptions) =>
  new Date(d + "T00:00:00+08:00").toLocaleDateString(locale(), {
    timeZone: "Asia/Manila",
    ...options,
  });

/** "Dec 20" */
export const shortDay = (d: string) =>
  dateText(d, { month: "short", day: "numeric" });

/** "Sunday, Dec 20" */
export const longDay = (d: string) =>
  `${dateText(d, { weekday: "long" })}, ${shortDay(d)}`;

/** At most this many bars, so each one has room for its amount. */
const mostBars = 7;

/** One bar per day for a week. Longer ranges add up a few days per bar. */
export function salesBars(
  sales: { day: string; total: number }[],
  today: string,
): SalesBar[] {
  const size = Math.max(1, Math.ceil(sales.length / mostBars));
  const bars: SalesBar[] = [];
  for (let i = 0; i < sales.length; i += size) {
    const group = sales.slice(i, i + size);
    const first = group[0].day;
    const last = group.at(-1)!.day;
    const now = last === today;
    bars.push({
      key: first,
      label:
        size > 1
          ? shortDay(first)
          : now
            ? t("Today")
            : dateText(first, { weekday: "short" }),
      detail:
        size === 1
          ? shortDay(first)
          : first === last
            ? ""
            : tr("to {day}", { day: shortDay(last) }),
      value: group.reduce((sum, d) => sum + d.total, 0),
      days: group.length,
      today: now,
    });
  }
  return bars;
}

/** The day with the most sales, or null when nothing was sold. */
export const bestDay = (sales: { day: string; total: number }[]) =>
  sales.reduce<{ day: string; total: number } | null>(
    (best, d) => (d.total > (best?.total ?? 0) ? d : best),
    null,
  );
