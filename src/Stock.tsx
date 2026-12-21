import { useState } from "react";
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
import { t } from "./i18n";

export default function Stock({
  state,
  open,
}: {
  state: State;
  open: (form: Form) => void;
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
      m.riceName ?? rice?.legacyMovementName ?? rice?.name ?? "Unknown variety"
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
            {t("Stock value at cost")} {money(value)}
            {uncosted ? ` · ${uncosted} ${t("without cost")}` : ""}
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
          Add Rice Variety
        </button>
      </div>
      <div className="stock-tools">
        <div className="stock-tabs">
          {["Active", "Archived", "Activity"].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                setSearch("");
                setLimit(20);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="stock-search">
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            aria-label="Find rice"
            placeholder="Find rice"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(20);
            }}
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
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
          No matching rice. Try a different name or clear the search.
        </p>
      ) : tab === "Activity" ? (
        <section className="panel">
          {activity.slice(0, limit).map((m) => (
            <div className="row" key={m.id}>
              <div className="grow">
                <strong>{movementName(m)}</strong>
                <small>
                  {labels[m.type]} ·{" "}
                  <time style={{ whiteSpace: "nowrap" }}>{stamp(m.at)}</time>
                </small>
                {m.reason && <small>{m.reason}</small>}
                {(m.supplier || m.cost) && (
                  <small>
                    {[m.supplier, m.cost ? money(m.cost) : ""]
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
              Show More
            </button>
          )}
        </section>
      ) : (
        <>
          <section className="panel">
            {!varieties.length && (
              <p className="empty">
                {archived
                  ? "No archived varieties. You can archive a variety when its stock reaches zero."
                  : "No active varieties. Add a variety or restore one from Archived."}
              </p>
            )}
            {varieties.map((r) => (
              <div className="row stock" key={r.id}>
                <div className="grow">
                  <h3>{r.name}</h3>
                  <small>
                    <span>Retail {money(r.retail)}/kg</span>
                    <span className="sack">
                      Wholesale {money(r.wholesale)}/kg
                    </span>
                    <span className="sack">{kg(r.sack)}/sack</span>
                    <span className="sack">
                      {r.cost
                        ? `${t("Cost")} ${money(r.cost)}/kg · ${t("Margin")} ${money(r.retail - r.cost)}`
                        : t("No cost set")}
                    </span>
                  </small>
                </div>
                {!archived && (
                  <div>
                    <b>{kg(r.stock)}</b>
                    {r.stock <= r.low && (
                      <small className="warn">
                        {r.stock ? "Low stock" : "Out of stock"}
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
                    Restore
                  </button>
                ) : (
                  <div className="stock-actions">
                    <button
                      className="btn secondary"
                      onClick={() => open({ kind: "delivery", id: r.id })}
                    >
                      <Plus size={19} />
                      Add Stock
                    </button>
                    {r.stock > 0 ? (
                      <button
                        className="btn secondary"
                        onClick={() => open({ kind: "removeStock", id: r.id })}
                      >
                        <Minus size={19} />
                        Remove Stock
                      </button>
                    ) : (
                      <button
                        className="btn secondary"
                        onClick={() => open({ kind: "archive", id: r.id })}
                      >
                        <Archive size={18} />
                        Archive
                      </button>
                    )}
                    <button
                      className="btn secondary edit"
                      aria-label={"Edit " + r.name}
                      onClick={() => open({ kind: "edit", id: r.id })}
                    >
                      <Pencil size={18} />
                      <span>Edit</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </section>
          {!archived && (
            <p className="stock-note">
              <Wheat size={18} />
              To remove a variety from checkout, bring its stock to zero, then
              choose Archive.
            </p>
          )}
        </>
      )}
    </>
  );
}
