import { useMemo, useState } from "react";
import {
  Plus,
  Minus,
  Pencil,
  Archive,
  RotateCcw,
  Wheat,
  Search,
  X,
} from "lucide-react";
import type { Form } from "./Forms";
import type { State } from "./ledger";
import { money, kg, stamp } from "./format";
import { t, tr } from "./i18n";
import StockMeter from "./StockMeter";
import { stockDays } from "./reportData";

export default function Stock({
  state,
  open,
  owner,
  unlock,
  now,
}: {
  state: State;
  now: number;
  open: (form: Form) => void;
  /** False while the owner PIN is on and locked: cost and margin stay hidden. */
  owner: boolean;
  unlock: () => void;
}) {
  const [tab, setTab] = useState("Active");
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const query = search.trim().replace(/\s+/g, " ").toLowerCase();
  const matches = (name: string) => name.toLowerCase().includes(query);
  const archived = tab === "Archived";
  const varieties = state.rice.filter(
    (r) => !!r.archived === archived && matches(r.name),
  );
  const riceById = new Map(state.rice.map((r) => [r.id, r]));
  function movementName(m: State["movements"][number]) {
    const rice = riceById.get(m.riceId);
    return (
      m.riceName ??
      rice?.legacyMovementName ??
      rice?.name ??
      t("Unknown variety")
    );
  }
  const activity =
    tab === "Activity" && query
      ? state.movements.filter(
          (m) =>
            matches(movementName(m)) ||
            matches(riceById.get(m.riceId)?.name ?? ""),
        )
      : state.movements;
  const active = state.rice.filter((r) => !r.archived);
  const value = active.reduce(
    (sum, r) => sum + Math.round((r.stock * (r.cost ?? 0)) / 1000),
    0,
  );
  const lasting = useMemo(
    () => new Map(stockDays(state, now)?.map((x) => [x.id, x.left])),
    [state, now],
  );
  const uncosted = active.filter((r) => !r.cost).length;
  const labels = {
    delivery: "Delivery",
    opening: "Opening stock",
    sale: "Sale",
    void: "Cancelled sale",
    removal: "Stock removed",
  };
  return (
    <>
      <div className="stock-head">
        <div>
          <h1>{t("Stock")}</h1>
          <p className="sub">
            {owner ? (
              <>
                {tr("The rice you have now cost you {amount}", {
                  amount: money(value),
                })}
                {uncosted ? ` · ${uncosted} ${t("without cost")}` : ""}
              </>
            ) : (
              <>
                {t(
                  "Cost and profit are hidden. Unlock with the owner PIN to see them.",
                )}{" "}
                <button type="button" className="link" onClick={unlock}>
                  {t("Show cost")}
                </button>
              </>
            )}
          </p>
        </div>
        <button
          className="btn primary"
          onClick={() => {
            setTab("Active");
            setSearch("");
            open({ kind: "addRice", id: "" });
          }}
        >
          <Plus size={21} />
          {t("Add Rice Variety")}
        </button>
      </div>
      <div className="stock-tools">
        <div className="stock-tabs">
          {["Active", "Archived", "Activity"].map((name) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => {
                setTab(name);
                setSearch("");
                setLimit(20);
              }}
            >
              {t(name)}
            </button>
          ))}
        </div>
        <div className="stock-search">
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            aria-label={t("Find rice")}
            placeholder={t("Find rice")}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(20);
            }}
          />
          {search && (
            <button
              type="button"
              aria-label={t("Clear search")}
              onClick={() => {
                setSearch("");
                setLimit(20);
              }}
            >
              <X size={19} />
            </button>
          )}
        </div>
      </div>
      {query && !(tab === "Activity" ? activity.length : varieties.length) ? (
        <p role="status" className="panel empty">
          {t("No matching rice. Try a different name or clear the search.")}
        </p>
      ) : tab === "Activity" ? (
        <section className="panel">
          {activity.slice(0, limit).map((m) => (
            <div className="row" key={m.id}>
              <div className="grow">
                <strong>{movementName(m)}</strong>
                <small>
                  {t(labels[m.type])} ·{" "}
                  <time style={{ whiteSpace: "nowrap" }}>{stamp(m.at)}</time>
                </small>
                {m.reason && <small>{m.reason}</small>}
                {(m.supplier || (m.cost && owner)) && (
                  <small>
                    {[
                      m.supplier,
                      m.cost && owner ? money(m.cost) : "",
                      m.fromDrawer && owner ? t("Paid from the drawer") : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                )}
              </div>
              <b className={m.grams < 0 ? "warn" : ""}>
                {m.grams > 0 ? "+" : ""}
                {kg(m.grams)}
              </b>
            </div>
          ))}
          {activity.length > limit && (
            <button
              className="btn secondary wide"
              onClick={() => setLimit(limit + 20)}
            >
              {t("Show More")}
            </button>
          )}
        </section>
      ) : (
        <>
          <section className="panel">
            {!varieties.length && (
              <p className="empty">
                {archived
                  ? t(
                      "No archived varieties. You can archive a variety when its stock reaches zero.",
                    )
                  : t(
                      "No active varieties. Add a variety or restore one from Archived.",
                    )}
              </p>
            )}
            {varieties.map((r) => (
              <div className="row stock" key={r.id}>
                <div className="grow">
                  <h3>{r.name}</h3>
                  <small className="facts">
                    <span>
                      {tr("{price}/kg retail", { price: money(r.retail) })}
                    </span>
                    <span>
                      {tr("{price}/kg wholesale", {
                        price: money(r.wholesale),
                      })}
                    </span>
                    <span>
                      {tr("{weight}/sack", { weight: kg(r.sack) })}
                      {r.sackPrice ? ` · ${money(r.sackPrice)}` : ""}
                    </span>
                    {owner && (
                      <span>
                        {r.cost
                          ? `${t("Cost")} ${money(r.cost)}/kg · ${t("Profit")} ${money(r.retail - r.cost)}/kg`
                          : t("No cost set")}
                      </span>
                    )}
                  </small>
                </div>
                {!archived && (
                  <div>
                    <b>{kg(r.stock)}</b>
                    <StockMeter rice={r} left={lasting.get(r.id)} />
                    {r.stock <= r.low && (
                      <small className="warn">
                        {r.stock ? t("Low stock") : t("Out of stock")}
                      </small>
                    )}
                  </div>
                )}
                {archived ? (
                  <button
                    className="btn secondary"
                    onClick={() => open({ kind: "restoreRice", id: r.id })}
                  >
                    <RotateCcw size={18} />
                    {t("Restore")}
                  </button>
                ) : (
                  <div className="stock-actions">
                    <button
                      className="btn secondary"
                      onClick={() => open({ kind: "delivery", id: r.id })}
                    >
                      <Plus size={19} />
                      {t("Add Stock")}
                    </button>
                    {r.stock > 0 ? (
                      <button
                        className="btn secondary"
                        onClick={() => open({ kind: "removeStock", id: r.id })}
                      >
                        <Minus size={19} />
                        {t("Remove Stock")}
                      </button>
                    ) : (
                      <button
                        className="btn secondary"
                        onClick={() => open({ kind: "archive", id: r.id })}
                      >
                        <Archive size={18} />
                        {t("Archive")}
                      </button>
                    )}
                    <button
                      className="btn secondary edit"
                      aria-label={tr("Edit {name}", { name: r.name })}
                      onClick={() => open({ kind: "edit", id: r.id })}
                    >
                      <Pencil size={18} />
                      <span>{t("Edit")}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </section>
          {!archived && (
            <p className="stock-note">
              <Wheat size={18} />
              {t(
                "To remove a variety from checkout, bring its stock to zero, then choose Archive.",
              )}
            </p>
          )}
        </>
      )}
    </>
  );
}
