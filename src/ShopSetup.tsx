import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import DemoFill from "./DemoFill";
import { sampleShop } from "./demoData";
import { fixed } from "./format";
import { explain, t, tr } from "./i18n";
import type { Rice, Shop, State } from "./ledger";
import { isDemo } from "./mode";

type Row = {
  key: number;
  name: string;
  retail: string;
  cost: string;
  sack: string;
  stock: string;
  from?: Rice;
};
const blankRow = (key: number): Row => ({
  key,
  name: "",
  retail: "",
  cost: "",
  sack: "50",
  stock: "",
});
const fields = [
  ["name", "Rice name"],
  ["retail", "Price (₱/kg)"],
  ["cost", "Cost (₱/kg, optional)"],
  ["sack", "Sack weight (kg)"],
  ["stock", "Stock now (kg)"],
] as const;

/** Turns one typed row into a variety, or null while something is missing. */
function variety(row: Row): Omit<Rice, "id"> | null {
  const retail = fixed(row.retail, 2);
  const cost = row.cost ? fixed(row.cost, 2) : undefined;
  const sack = fixed(row.sack, 3);
  const stock = fixed(row.stock || "0", 3);
  if (!row.name.trim() || !retail || !sack || stock === null) return null;
  if (cost === null || cost === 0) return null;
  // A changed price makes the sample wholesale and sack prices meaningless.
  const same = row.from?.retail === retail && row.from.sack === sack;
  return {
    name: row.name,
    retail,
    wholesale: same ? row.from!.wholesale : retail,
    sack,
    low: row.from?.low ?? 20_000,
    stock,
    ...(cost ? { cost } : {}),
    ...(same && row.from!.sackPrice ? { sackPrice: row.from!.sackPrice } : {}),
  };
}

export default function ShopSetup({
  state,
  start,
}: {
  state: State;
  start: (
    shop: Omit<Shop, "pin">,
    varieties: Omit<Rice, "id">[],
  ) => Promise<void>;
}) {
  const [name, setName] = useState(isDemo ? "" : (state.shop?.name ?? ""));
  const [address, setAddress] = useState(
    isDemo ? "" : (state.shop?.address ?? ""),
  );
  const [phone, setPhone] = useState(isDemo ? "" : (state.shop?.phone ?? ""));
  const [rows, setRows] = useState<Row[]>(() => {
    const own = state.rice
      .filter((r) => !r.archived)
      .map((r, key) => ({
        key,
        name: r.name,
        retail: (r.retail / 100).toFixed(2),
        cost: r.cost ? (r.cost / 100).toFixed(2) : "",
        sack: String(r.sack / 1000),
        stock: String(r.stock / 1000),
        from: r,
      }));
    return own.length ? own : [blankRow(0)];
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const varieties = rows.map(variety);
  const complete = varieties.filter((v) => v !== null);
  const ready =
    !!name.trim() && !!rows.length && complete.length === rows.length;
  const change = (key: number, field: keyof Row, value: string) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setError("");
    try {
      await start(
        {
          name,
          ...(address.trim() ? { address } : {}),
          ...(phone.trim() ? { phone } : {}),
          footer: state.shop?.footer,
        },
        complete,
      );
    } catch (reason) {
      setError(explain(reason, "Could not save. Try again."));
      setSaving(false);
    }
  }
  return (
    <form className="rp-form setup" onSubmit={submit}>
      <h2>{t("Set Up My Shop")}</h2>
      <p className="rp-form-subtitle">
        {t(
          isDemo
            ? "Enter the shop's own rice and prices. The sample sales, customers and expenses are cleared."
            : "Enter the shop's own rice and prices. You can change them later in Stock.",
        )}
      </p>
      <DemoFill
        fill={() => {
          setName(sampleShop.name);
          setAddress(sampleShop.address);
          setPhone(sampleShop.phone);
        }}
      />
      <label>
        {t("Store name")}
        <input
          required
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="rp-form-pair">
        <label>
          {t("Address (optional)")}
          <input
            maxLength={120}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </label>
        <label>
          {t("Phone (optional)")}
          <input
            maxLength={20}
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
      </div>
      <h3>{t("Rice varieties")}</h3>
      {rows.map((row, i) => (
        <fieldset className="setup-row" key={row.key}>
          <legend className="sr-only">{tr("Variety {n}", { n: i + 1 })}</legend>
          {fields.map(([field, label]) => (
            <label key={field} className={"setup-" + field}>
              {t(label)}
              <input
                inputMode={field === "name" ? "text" : "decimal"}
                maxLength={field === "name" ? 60 : 16}
                value={row[field]}
                onChange={(e) => change(row.key, field, e.target.value)}
              />
            </label>
          ))}
          <button
            type="button"
            className="gear"
            aria-label={tr("Remove {name}", {
              name: row.name || tr("Variety {n}", { n: i + 1 }),
            })}
            onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
          >
            <X size={18} />
            <span>{t("Remove")}</span>
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="btn secondary"
        onClick={() =>
          setRows([
            ...rows,
            blankRow(Math.max(-1, ...rows.map((r) => r.key)) + 1),
          ])
        }
      >
        <Plus size={18} />
        {t("Add Another Variety")}
      </button>
      {error && (
        <p className="rp-form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn primary" disabled={!ready || saving}>
        {saving ? t("Saving…") : t("Start With My Shop")}
      </button>
      <p className="rp-form-hint">
        {ready
          ? isDemo
            ? t("Restore Demo Data in Settings brings the samples back.")
            : state.rice.length > 0 &&
              t(
                "All sales, customers and expenses that are here now are erased.",
              )
          : t(
              "Enter the store name, and a name, price and sack weight for each rice.",
            )}
      </p>
    </form>
  );
}
