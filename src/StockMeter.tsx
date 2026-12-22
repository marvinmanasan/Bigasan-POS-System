import Meter from "./Meter";
import { days, t, tr } from "./i18n";
import type { Rice } from "./ledger";

/** Days left in words, such as "about 6 days". */
export const timeLeft = (left: number) =>
  left < 1
    ? t("less than 1 day")
    : tr("about {time}", { time: days(Math.floor(left)) });

/** From this many days left, the shop should order now, or soon. */
export const orderNow = (left: number) => left <= 3;
export const orderSoon = (left: number) => left < 7;

/**
 * How long one rice lasts, with the same bar and colors as Reports. Without
 * enough sales to tell, the bar compares the stock with its warning level.
 */
export default function StockMeter({
  rice,
  left,
}: {
  rice: Rice;
  left?: number | null;
}) {
  const low = rice.stock <= rice.low;
  const known = left != null;
  return (
    <>
      {known && left > 0 && (
        <small className="stock-time">
          {tr("{time} left", { time: timeLeft(left) })}
        </small>
      )}
      <Meter
        value={known ? left / 30 : rice.stock / Math.max(1, rice.low * 5)}
        tone={
          known && orderNow(left)
            ? "over"
            : low || (known && orderSoon(left))
              ? "low"
              : ""
        }
      />
    </>
  );
}
