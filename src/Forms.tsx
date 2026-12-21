import { useRef, useState, type FormEvent } from "react";
import { kg, money, stamp } from "./format";
import {
  balance,
  type Action,
  type Rice,
  type State,
  type Unit,
} from "./ledger";
import "./forms.css";

export type Form = {
  kind:
    | "edit"
    | "delivery"
    | "customer"
    | "addRice"
    | "removeStock"
    | "archive"
    | "restoreRice";
  id: string;
};
type Submit = (action: Action) => Promise<void>;

function fixed(value: string, places: number) {
  if (!new RegExp(`^\\d+(\\.\\d{0,${places}})?$`).test(value)) return null;
  const [integer, fraction = ""] = value.split(".");
  const result =
    Number(integer) * 10 ** places + Number(fraction.padEnd(places, "0"));
  return Number.isSafeInteger(result) ? result : null;
}

function useSubmit(submit: Submit) {
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function save(
    event: FormEvent<HTMLFormElement>,
    action: Action | null,
  ) {
    event.preventDefault();
    if (lock.current || !action) return;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      await submit(action);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save. Try again.",
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return { save, pending, error };
}

function Delivery({
  rice,
  submit,
  remove,
}: {
  rice: Rice;
  submit: Submit;
  remove: boolean;
}) {
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<Unit>("Kilo");
  const { save, pending, error } = useSubmit(submit);
  const unitGrams = { Kilo: 1000, Gantang: 2250, Sack: rice.sack }[unit];
  const decimal = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(quantity);
  const weight = decimal ? Number(quantity) * unitGrams : NaN;
  const grams = Math.round(weight);
  const valid =
    Number.isSafeInteger(grams) &&
    grams > 0 &&
    Math.abs(weight - grams) <= 1e-7;

  const remaining = rice.stock + (remove ? -grams : grams);
  const canSave =
    valid &&
    Number.isSafeInteger(remaining) &&
    remaining >= 0 &&
    (!remove || !!reason.trim());
  if (confirm && canSave)
    return (
      <form
        className="rp-form"
        onSubmit={(e) =>
          void save(e, { type: "removeStock", riceId: rice.id, grams, reason })
        }
      >
        <h2>Remove {kg(grams)}?</h2>
        <p>
          {rice.name} will go from {kg(rice.stock)} to {kg(remaining)}. This
          will not count as a sale.
        </p>
        <p className="rp-form-subtitle">Reason · {reason}</p>
        <button type="submit" className="btn danger" disabled={pending}>
          Confirm Removal
        </button>
        <button
          type="button"
          className="btn secondary"
          disabled={pending}
          onClick={() => setConfirm(false)}
        >
          Go Back
        </button>
      </form>
    );
  return (
    <form
      className="rp-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSave) return;
        if (remove) setConfirm(true);
        else void save(event, { type: "deliver", riceId: rice.id, grams });
      }}
    >
      <h2>{remove ? "Remove Stock" : "Add Stock"}</h2>
      <p className="rp-form-subtitle">
        {rice.name} · {kg(rice.stock)} on hand
      </p>
      <div className="rp-form-pair">
        <label>
          Unit
          <select
            value={unit}
            onChange={(event) => setUnit(event.target.value as Unit)}
          >
            <option>Kilo</option>
            <option>Gantang</option>
            <option>Sack</option>
          </select>
        </label>
        <label>
          Quantity
          <input
            required
            aria-invalid={!!quantity && !valid}
            inputMode="decimal"
            placeholder="0"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </label>
      </div>
      {unit !== "Kilo" && (
        <p className="rp-form-hint">
          1 {unit.toLowerCase()} = {kg(unitGrams)}
        </p>
      )}
      {quantity && !valid && (
        <p className="rp-form-error" role="alert">
          {decimal
            ? "Enter a positive quantity measured in whole grams."
            : "Use digits and a decimal point, such as 1.25."}
        </p>
      )}
      <div className="rp-form-total">
        <span>{remove ? "Stock to remove" : "Stock to add"}</span>
        <strong>{valid ? kg(grams) : "—"}</strong>
      </div>
      {valid && remaining >= 0 && (
        <p className="rp-form-hint">
          Stock after this change · {kg(remaining)}
        </p>
      )}
      {valid && remaining < 0 && (
        <p role="alert" className="rp-form-error">
          Only {kg(rice.stock)} available.
        </p>
      )}
      {remove && (
        <label>
          Reason
          <input
            required
            value={reason}
            maxLength={150}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Damaged sack"
          />
        </label>
      )}
      {error && (
        <p className="rp-form-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="btn primary"
        type="submit"
        disabled={!canSave || pending}
      >
        {remove ? "Review Removal" : pending ? "Adding…" : "Add Stock"}
      </button>
    </form>
  );
}

function EditRice({ rice, submit }: { rice: Rice; submit: Submit }) {
  const isNew = !rice.id;
  const [opening, setOpening] = useState("");
  const initialGrams = fixed(opening || "0", 3);
  const [name, setName] = useState(rice.name);
  const [retail, setRetail] = useState(
    isNew ? "" : (rice.retail / 100).toFixed(2),
  );
  const [wholesale, setWholesale] = useState(
    isNew ? "" : (rice.wholesale / 100).toFixed(2),
  );
  const [sack, setSack] = useState(String(rice.sack / 1000));
  const [low, setLow] = useState(String(rice.low / 1000));
  const { save, pending, error } = useSubmit(submit);
  const retailCents = fixed(retail, 2);
  const wholesaleCents = fixed(wholesale, 2);
  const sackGrams = fixed(sack, 3);
  const lowGrams = fixed(low, 3);
  const action: Action | null =
    name.trim() &&
    retailCents &&
    wholesaleCents &&
    sackGrams &&
    lowGrams !== null &&
    initialGrams !== null
      ? isNew
        ? {
            type: "addRice",
            rice: {
              name,
              retail: retailCents,
              wholesale: wholesaleCents,
              sack: sackGrams,
              low: lowGrams,
              stock: initialGrams,
            },
          }
        : {
            type: "edit",
            rice: {
              ...rice,
              name: name.trim(),
              retail: retailCents,
              wholesale: wholesaleCents,
              sack: sackGrams,
              low: lowGrams,
            },
          }
      : null;

  return (
    <form className="rp-form" onSubmit={(event) => void save(event, action)}>
      <h2>{isNew ? "Add Rice Variety" : "Edit Rice"}</h2>
      <label>
        Rice name
        <input
          required
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className="rp-form-pair">
        <label>
          Retail (₱/kg)
          <input
            required
            inputMode="decimal"
            value={retail}
            onChange={(event) => setRetail(event.target.value)}
          />
        </label>
        <label>
          Wholesale (₱/kg)
          <input
            required
            inputMode="decimal"
            value={wholesale}
            onChange={(event) => setWholesale(event.target.value)}
          />
        </label>
        <label>
          Sack weight (kg)
          <input
            required
            inputMode="decimal"
            value={sack}
            onChange={(event) => setSack(event.target.value)}
          />
        </label>
        <label>
          Low stock (kg)
          <input
            required
            inputMode="decimal"
            value={low}
            onChange={(event) => setLow(event.target.value)}
          />
        </label>
      </div>
      {isNew && (
        <label>
          Opening stock (kg)
          <input
            inputMode="decimal"
            placeholder="0"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
          />
        </label>
      )}
      {initialGrams === null && (
        <p className="rp-form-error" role="alert">
          Enter a non-negative weight with up to three decimal places.
        </p>
      )}
      {!action &&
        (!isNew || (retail && wholesale && name && initialGrams !== null)) && (
          <p className="rp-form-error" role="alert">
            Enter a rice name, positive prices and sack weight, and a valid
            low-stock amount.
          </p>
        )}
      {error && (
        <p className="rp-form-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="btn primary"
        type="submit"
        disabled={!action || pending}
      >
        {pending ? "Saving…" : isNew ? "Add Variety" : "Save Changes"}
      </button>
    </form>
  );
}

function Customer({
  state,
  name,
  submit,
}: {
  state: State;
  name: string;
  submit: Submit;
}) {
  const [payment, setPayment] = useState("");
  const { save, pending, error } = useSubmit(submit);
  const purchases = state.sales.filter((s) => !s.voided && s.customer === name);
  const owed = balance(state, name);
  const history = state.payments
    .filter((entry) => entry.customer === name)
    .sort((a, b) => b.at - a.at);
  const amount = fixed(payment, 2);
  const valid = amount !== null && amount > 0 && amount <= owed;

  return (
    <div className="rp-form">
      <h2>{name}</h2>
      <div className="rp-form-total">
        <span>Unpaid balance</span>
        <strong>{money(owed)}</strong>
      </div>
      {owed > 0 && (
        <form
          className="rp-form"
          onSubmit={(event) =>
            void save(
              event,
              valid ? { type: "pay", customer: name, amount } : null,
            )
          }
        >
          <label>
            Payment Amount
            <input
              required
              inputMode="decimal"
              placeholder="₱0.00"
              value={payment}
              onChange={(event) => setPayment(event.target.value)}
            />
          </label>
          <button
            className="btn secondary"
            type="button"
            disabled={pending}
            onClick={() => setPayment((owed / 100).toFixed(2))}
          >
            Pay Full Balance
          </button>
          {payment && !valid && (
            <p className="rp-form-error" role="alert">
              {amount !== null && amount > owed
                ? "The payment is larger than the unpaid balance."
                : "Enter a valid amount above zero."}
            </p>
          )}
          {valid && (
            <p className="rp-form-hint">
              Balance after payment {money(owed - amount)}
            </p>
          )}
          {error && (
            <p className="rp-form-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="btn primary"
            type="submit"
            disabled={!valid || pending}
          >
            {pending ? "Recording…" : "Record Payment"}
          </button>
        </form>
      )}
      <section aria-labelledby="rp-payment-history">
        <h3 id="rp-payment-history">Payment History</h3>
        {history.length ? (
          <ul className="rp-form-history">
            {history.map((entry) => (
              <li key={entry.id}>
                <time dateTime={new Date(entry.at).toISOString()}>
                  {stamp(entry.at)}
                </time>
                <strong>{money(entry.amount)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rp-form-hint">No payments recorded yet.</p>
        )}
      </section>
      <section aria-labelledby="rp-credit-history">
        <h3 id="rp-credit-history">Credit Purchases</h3>
        {purchases.length ? (
          <ul className="rp-form-history">
            {purchases.map((sale) => (
              <li key={sale.id}>
                <span>
                  {sale.lines.map((l) => l.name).join(", ")}
                  <small>{stamp(sale.at)}</small>
                </span>
                <strong>{money(sale.total)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rp-form-hint">No credit purchases yet.</p>
        )}
      </section>
    </div>
  );
}

export default function Forms({
  state,
  form,
  submit,
}: {
  state: State;
  form: Form;
  submit: Submit;
}) {
  if (form.kind === "customer")
    return (
      <Customer key={form.id} state={state} name={form.id} submit={submit} />
    );
  if (form.kind === "addRice")
    return (
      <EditRice
        rice={{
          id: "",
          name: "",
          stock: 0,
          low: 10000,
          sack: 50000,
          retail: 0,
          wholesale: 0,
        }}
        submit={submit}
      />
    );
  const rice = state.rice.find((entry) => entry.id === form.id);
  if (!rice) return <p role="alert">This rice variety is unavailable.</p>;
  if (form.kind === "archive" || form.kind === "restoreRice") {
    const archive = form.kind === "archive";
    return (
      <div className="rp-form">
        <h2>
          {archive ? "Archive" : "Restore"} {rice.name}?
        </h2>
        <p>
          {archive
            ? "This removes the variety from checkout. Receipts and stock history stay available. You can restore it later."
            : "Return this variety to Stock and add a delivery before selling it."}
        </p>
        <button
          type="button"
          className="btn primary"
          onClick={() =>
            void submit({
              type: archive ? "archive" : "restoreRice",
              riceId: rice.id,
            })
          }
        >
          {archive ? "Archive Variety" : "Restore Variety"}
        </button>
      </div>
    );
  }
  return form.kind === "edit" ? (
    <EditRice key={form.id} rice={rice} submit={submit} />
  ) : (
    <Delivery
      remove={form.kind === "removeStock"}
      key={form.id}
      rice={rice}
      submit={submit}
    />
  );
}
