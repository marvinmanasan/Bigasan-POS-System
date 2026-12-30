import { print } from "./native";
import { useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Printer,
  Share2,
  Undo2,
  UsersRound,
} from "lucide-react";
import { kg, money, stamp } from "./format";
import { t, tr, unitText } from "./i18n";
import { isDemo } from "./mode";
import type { Line, Sale, Shop } from "./ledger";

export const receiptNumber = (s: Sale) =>
  s.id.startsWith("demo-")
    ? s.id.replace("demo-", "").toUpperCase()
    : s.id.slice(0, 8).toUpperCase();

const notOfficial = isDemo
  ? "Demo only · Not an official receipt"
  : "Not an official receipt";

export const paidBy = (s: Sale) =>
  s.customer ? "Credit" : (s.method ?? "Cash");

const undoWindow = 60_000;

const lineDetail = (l: Line) =>
  tr(
    l.sackPrice
      ? "{qty} · {weight} at {price}/sack"
      : "{qty} · {weight} at {price}/kg",
    {
      qty: unitText(l.qty, l.unit),
      weight: kg(l.grams),
      price: money(l.sackPrice ?? l.price),
    },
  );
const discountLabel = (s: Sale) =>
  s.senior ? `${t("Senior/PWD discount")} · ID ${s.seniorId}` : t("Discount");
const downLabel = (s: Sale) =>
  t("Down payment") +
  (s.method && s.method !== "Cash"
    ? ` · ${t(s.method)}${s.reference ? ` ${s.reference}` : ""}`
    : "");

export function receiptText(s: Sale, shop?: Shop) {
  const rows = [
    shop?.name ?? "Bigasan POS",
    shop?.address,
    shop?.phone,
    `#${receiptNumber(s)} · ${stamp(s.at)}`,
    "",
    ...s.lines.map((l) => `${l.name} · ${lineDetail(l)}  ${money(l.total)}`),
    ...(s.discount ? [`${discountLabel(s)} -${money(s.discount)}`] : []),
    `${t("Total")} ${money(s.total)}`,
    ...(s.customer
      ? [
          `${t("Credit")} · ${s.customer}`,
          ...(s.cash ? [`${downLabel(s)} ${money(s.cash)}`] : []),
          `${t("Added to credit")} ${money(s.total - s.cash)}`,
        ]
      : s.method && s.method !== "Cash"
        ? [
            `${t(s.method)}${s.reference ? ` · ${t("Ref")} ${s.reference}` : ""}`,
          ]
        : [
            `${t("Cash received")} ${money(s.cash)}`,
            `${t("Change")} ${money(s.cash - s.total)}`,
          ]),
    ...(s.voided ? [t("Cancelled").toUpperCase()] : []),
    "",
    shop?.footer,
    t(notOfficial),
  ];
  return rows.filter((row) => row !== undefined).join("\n");
}

export default function Receipt({
  sale: s,
  shop,
  go,
  cancel,
  credit,
  pin,
  undo,
  notify,
}: {
  sale: Sale;
  shop?: Shop;
  go: () => void;
  cancel: () => void;
  /** Opens the credit account of the customer. */
  credit?: () => void;
  /** The owner PIN is asked before a cancel. */
  pin: boolean;
  undo?: () => void;
  notify: (message: string) => void;
}) {
  const [now, setNow] = useState(Date.now);
  const left = Math.ceil((s.at + undoWindow - now) / 1000);
  const canUndo = !!undo && !s.voided && left > 0 && left <= 60;
  useEffect(() => {
    if (!canUndo) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [canUndo]);
  async function share() {
    const text = receiptText(s, shop);
    try {
      if (navigator.share) {
        await navigator.share({ title: t("Sale Receipt"), text });
        return;
      }
      await navigator.clipboard.writeText(text);
      notify(t("Receipt copied"));
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      notify(t("Could not share. Use Print instead."));
    }
  }
  const subtotal = s.lines.reduce((sum, l) => sum + l.total, 0);
  return (
    <div className="receipt">
      {undo && !s.voided && (
        <p className="receipt-saved no-print" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          {t("Sale saved")}
        </p>
      )}
      <div className="receipt-shop">
        <strong>{shop?.name ?? "Bigasan POS"}</strong>
        {shop?.address && <small>{shop.address}</small>}
        {shop?.phone && <small>{shop.phone}</small>}
      </div>
      <h2>{s.voided ? t("Cancelled Sale") : t("Sale Receipt")}</h2>
      <p className="sub">
        #{receiptNumber(s)} · {stamp(s.at)}
      </p>
      <p className="badge">
        {s.wholesale ? t("Wholesale") : t("Retail")} · {t(paidBy(s))}
        {s.customer ? " · " + s.customer : ""}
      </p>
      {s.lines.map((l, i) => (
        <div key={i} className="pair ruled">
          <div>
            <strong>{l.name}</strong>
            <small>{lineDetail(l)}</small>
          </div>
          <strong>{money(l.total)}</strong>
        </div>
      ))}
      {!!s.discount && (
        <>
          <div className="pair">
            {t("Subtotal")} <b>{money(subtotal)}</b>
          </div>
          <div className="pair">
            {discountLabel(s)} <b>−{money(s.discount)}</b>
          </div>
        </>
      )}
      <div className="pair total">
        {t("Total")} <b>{money(s.total)}</b>
      </div>
      {s.customer ? (
        <>
          {!!s.cash && (
            <div className="pair">
              {downLabel(s)} <b>{money(s.cash)}</b>
            </div>
          )}
          <div className="pair">
            {t("Added to credit")} <b>{money(s.total - s.cash)}</b>
          </div>
        </>
      ) : s.method && s.method !== "Cash" ? (
        <div className="pair">
          {t(s.method)}
          {s.reference ? ` · ${t("Ref")} ${s.reference}` : ""}
          <b>{money(s.total)}</b>
        </div>
      ) : (
        <>
          <div className="pair">
            {t("Cash received")} <b>{money(s.cash)}</b>
          </div>
          <div className="pair receipt-change">
            {t("Change")} <b>{money(s.cash - s.total)}</b>
          </div>
        </>
      )}
      {s.voided && (
        <p className="receipt-cancelled">
          <Ban size={18} aria-hidden="true" />
          <span>
            <strong>
              {t("Cancelled")}
              {s.voidedAt ? ` ${stamp(s.voidedAt)}` : ""}
            </strong>{" "}
            {t("The rice went back to stock. This sale is not counted.")}
          </span>
        </p>
      )}
      {shop?.footer && <p className="receipt-footer">{shop.footer}</p>}
      <p className="sub">{t(notOfficial)}</p>
      {/* A new sale leads to the next customer. An old receipt was opened to be
          printed or fixed. */}
      {undo && (
        <button className="btn primary wide no-print" onClick={go}>
          {t("New Sale")}
        </button>
      )}
      <div className="receipt-tools no-print">
        <button
          className={"btn " + (undo ? "secondary" : "primary")}
          onClick={() => print()}
        >
          <Printer size={18} />
          {t("Print")}
        </button>
        <button className="btn secondary" onClick={() => void share()}>
          <Share2 size={18} />
          {t("Share")}
        </button>
        {!undo && credit && !s.voided && (
          <button className="btn secondary wide" onClick={credit}>
            <UsersRound size={18} />
            {tr("See credit of {name}", { name: s.customer! })}
          </button>
        )}
      </div>
      {canUndo ? (
        <div className="receipt-undo no-print">
          <button className="btn secondary wide" onClick={undo}>
            <Undo2 size={18} />
            {t("Undo Sale")} ({left}s)
          </button>
          <small>
            {t(
              "Shows for 60 seconds after a sale. Later, an owner can cancel from Sales History.",
            )}
          </small>
        </div>
      ) : (
        !s.voided && (
          <div className="receipt-fix no-print">
            <div>
              <strong>{t("Wrong sale?")}</strong>
              <p>
                {t(
                  "Cancel it to return the rice to stock and take the amount off your sales.",
                )}
                {pin && " " + t("This needs the owner PIN.")}
              </p>
            </div>
            <button className="btn danger" onClick={cancel}>
              <Ban size={18} />
              {t("Cancel Sale")}
            </button>
          </div>
        )
      )}
    </div>
  );
}
