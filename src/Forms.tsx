import { useRef, useState, type FormEvent } from "react";
import { Pencil, Printer, UserMinus } from "lucide-react";
import DemoFill from "./DemoFill";
import { sampleCustomer, sampleExpenses, sampleRice, turn } from "./demoData";
import { day, fixed, kg, money, stamp } from "./format";
import { days, explain, t, tr } from "./i18n";
import {
  account,
  averageCost,
  balance,
  drawer,
  expenseCategories,
  methods,
  livePayments,
  type Action,
  type Measure,
  type Method,
  type Rice,
  type State,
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
    | "restoreRice"
    | "expense"
    | "close"
    | "profile";
  id: string;
};
type Submit = (action: Action) => Promise<void>;
/** Asks before cancelling an entry. The text names the entry. */
type CancelEntry = (action: Action, text: string) => void;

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
      setError(explain(reason, "Could not save. Try again."));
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
  owner,
}: {
  rice: Rice;
  submit: Submit;
  remove: boolean;
  owner: boolean;
}) {
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<Measure>("Kilo");
  const [supplier, setSupplier] = useState("");
  const [costText, setCostText] = useState("");
  const [fromDrawer, setFromDrawer] = useState(false);
  const paid = costText ? fixed(costText, 2) : 0;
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
    (!remove || !!reason.trim()) &&
    (remove || paid !== null);
  if (confirm && canSave)
    return (
      <form
        className="rp-form"
        onSubmit={(e) =>
          void save(e, { type: "removeStock", riceId: rice.id, grams, reason })
        }
      >
        <h2>{tr("Remove {weight}?", { weight: kg(grams) })}</h2>
        <p>
          {tr(
            "{name} will go from {from} to {to}. This will not count as a sale.",
            { name: rice.name, from: kg(rice.stock), to: kg(remaining) },
          )}
        </p>
        <p className="rp-form-subtitle">
          {tr("Reason · {reason}", { reason })}
        </p>
        <button type="submit" className="btn danger" disabled={pending}>
          {t("Confirm Removal")}
        </button>
        <button
          type="button"
          className="btn secondary"
          disabled={pending}
          onClick={() => setConfirm(false)}
        >
          {t("Go Back")}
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
        else
          void save(event, {
            type: "deliver",
            riceId: rice.id,
            grams,
            ...(supplier.trim() ? { supplier } : {}),
            ...(paid ? { cost: paid, fromDrawer } : {}),
          });
      }}
    >
      <h2>{remove ? t("Remove Stock") : t("Add Stock")}</h2>
      <DemoFill
        fill={() => {
          if (remove) {
            setUnit("Kilo");
            setQuantity(String(Math.min(2, rice.stock / 1000)));
            setReason(t("Wet sack"));
            return;
          }
          setUnit("Sack");
          setQuantity("2");
          setSupplier("Nueva Ecija Mill");
          // The real cost stays hidden while the owner PIN is locked.
          const perKilo =
            (owner && rice.cost) || Math.round(rice.retail * 0.85);
          setCostText(((perKilo * rice.sack * 2) / 100_000).toFixed(2));
          setFromDrawer(false);
        }}
      />
      <p className="rp-form-subtitle">
        {tr("{name} · {weight} on hand", {
          name: rice.name,
          weight: kg(rice.stock),
        })}
      </p>
      <div className="rp-form-pair">
        <label>
          {t("Unit")}
          <select
            value={unit}
            onChange={(event) => setUnit(event.target.value as Measure)}
          >
            <option value="Kilo">{t("Kilo")}</option>
            <option value="Gantang">{t("Gantang")}</option>
            <option value="Sack">{t("Sack")}</option>
          </select>
        </label>
        <label>
          {t("Quantity")}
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
          {tr("1 {unit} = {weight}", {
            unit: t(unit.toLowerCase()),
            weight: kg(unitGrams),
          })}
        </p>
      )}
      {quantity && !valid && (
        <p className="rp-form-error" role="alert">
          {decimal
            ? t("Enter a positive quantity measured in whole grams.")
            : t("Use digits and a decimal point, such as 1.25.")}
        </p>
      )}
      <div className="rp-form-total">
        <span>{remove ? t("Stock to remove") : t("Stock to add")}</span>
        <strong>{valid ? kg(grams) : "—"}</strong>
      </div>
      {valid && remaining >= 0 && (
        <p className="rp-form-hint">
          {tr("Stock after this change · {weight}", {
            weight: kg(remaining),
          })}
        </p>
      )}
      {valid && remaining < 0 && (
        <p role="alert" className="rp-form-error">
          {tr("Only {weight} available.", { weight: kg(rice.stock) })}
        </p>
      )}
      {!remove && (
        <div className="rp-form-pair">
          <label>
            {t("Supplier (optional)")}
            <input
              maxLength={60}
              value={supplier}
              placeholder={t("e.g. Nueva Ecija Mill")}
              onChange={(e) => setSupplier(e.target.value)}
            />
          </label>
          <label>
            {t("Total cost paid (₱, optional)")}
            <input
              inputMode="decimal"
              value={costText}
              placeholder="0.00"
              aria-invalid={paid === null}
              onChange={(e) => setCostText(e.target.value)}
            />
          </label>
        </div>
      )}
      {!remove && paid === null && (
        <p className="rp-form-error" role="alert">
          {t("Enter the cost in pesos, such as 2600 or 2600.50.")}
        </p>
      )}
      {!remove && !!paid && (
        <label>
          {t("Paid from")}
          <select
            value={fromDrawer ? "drawer" : "other"}
            onChange={(e) => setFromDrawer(e.target.value === "drawer")}
          >
            <option value="other">{t("Other money")}</option>
            <option value="drawer">{t("Cash drawer")}</option>
          </select>
        </label>
      )}
      {!remove && !!paid && valid && owner && (
        <p className="rp-form-hint">
          {t("Cost per kilo becomes")} {money(averageCost(rice, grams, paid))}
          {rice.cost ? ` (${t("was")} ${money(rice.cost)})` : ""}
          {rice.cost && rice.stock > 0
            ? `. ${t("This is the average of the old and new stock.")}`
            : ""}
        </p>
      )}
      {remove && (
        <label>
          {t("Reason")}
          <input
            required
            value={reason}
            maxLength={150}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("e.g. Damaged sack")}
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
        {remove ? t("Review Removal") : pending ? t("Adding…") : t("Add Stock")}
      </button>
      {!quantity ? (
        <p className="rp-form-hint">{t("Enter a quantity to continue.")}</p>
      ) : remove && valid && remaining >= 0 && !reason.trim() ? (
        <p className="rp-form-hint">{t("Enter a reason to continue.")}</p>
      ) : null}
    </form>
  );
}

function EditRice({
  rice,
  state,
  submit,
}: {
  rice: Rice;
  state: State;
  submit: Submit;
}) {
  const isNew = !rice.id;
  // Another device can change the variety while this form is open.
  const [was] = useState(rice);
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
  const [cost, setCost] = useState(
    rice.cost ? (rice.cost / 100).toFixed(2) : "",
  );
  const costCents = cost ? fixed(cost, 2) : undefined;
  const [sackPrice, setSackPrice] = useState(
    rice.sackPrice ? (rice.sackPrice / 100).toFixed(2) : "",
  );
  const sackCents = sackPrice ? fixed(sackPrice, 2) : undefined;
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
    initialGrams !== null &&
    costCents !== null &&
    costCents !== 0 &&
    sackCents !== null &&
    sackCents !== 0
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
              ...(costCents ? { cost: costCents } : {}),
              ...(sackCents ? { sackPrice: sackCents } : {}),
            },
          }
        : {
            type: "edit",
            was,
            rice: {
              ...rice,
              name: name.trim(),
              retail: retailCents,
              wholesale: wholesaleCents,
              sack: sackGrams,
              low: lowGrams,
              cost: costCents,
              sackPrice: sackCents,
            },
          }
      : null;

  return (
    <form className="rp-form" onSubmit={(event) => void save(event, action)}>
      <h2>{isNew ? t("Add Rice Variety") : t("Edit Rice")}</h2>
      <DemoFill
        fill={() => {
          if (!isNew) {
            setRetail(((rice.retail + 200) / 100).toFixed(2));
            setWholesale(((rice.wholesale + 200) / 100).toFixed(2));
            return t("Prices up by ₱2 per kilo");
          }
          setName(sampleRice(state));
          setRetail("70");
          setWholesale("62");
          setSack("25");
          setSackPrice("");
          setLow("10");
          setCost("55");
          setOpening("50");
        }}
      />
      <label>
        {t("Rice name")}
        <input
          required
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className="rp-form-pair">
        <label>
          {t("Retail (₱/kg)")}
          <input
            required
            inputMode="decimal"
            value={retail}
            onChange={(event) => setRetail(event.target.value)}
          />
        </label>
        <label>
          {t("Wholesale (₱/kg)")}
          <input
            required
            inputMode="decimal"
            value={wholesale}
            onChange={(event) => setWholesale(event.target.value)}
          />
        </label>
        <label>
          {t("Sack weight (kg)")}
          <input
            required
            inputMode="decimal"
            value={sack}
            onChange={(event) => setSack(event.target.value)}
          />
        </label>
        <label>
          {t("Price per sack (₱, optional)")}
          <input
            inputMode="decimal"
            value={sackPrice}
            placeholder={
              retailCents && sackGrams
                ? ((retailCents * sackGrams) / 100_000).toFixed(2)
                : "0.00"
            }
            aria-invalid={sackCents === null || sackCents === 0}
            onChange={(event) => setSackPrice(event.target.value)}
          />
        </label>
        <label>
          {t("Low stock (kg)")}
          <input
            required
            inputMode="decimal"
            value={low}
            onChange={(event) => setLow(event.target.value)}
          />
        </label>
        <label>
          {t("Cost (₱/kg, optional)")}
          <input
            inputMode="decimal"
            value={cost}
            placeholder="0.00"
            aria-invalid={costCents === null || costCents === 0}
            onChange={(event) => setCost(event.target.value)}
          />
        </label>
      </div>
      {retailCents && costCents ? (
        <p className="rp-form-hint">
          {t("Profit")} {money(retailCents - costCents)}/kg {t("retail")}
          {wholesaleCents
            ? ` · ${money(wholesaleCents - costCents)}/kg ${t("wholesale")}`
            : ""}
        </p>
      ) : null}
      {isNew && (
        <label>
          {t("Opening stock (kg)")}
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
          {t("Enter a non-negative weight with up to three decimal places.")}
        </p>
      )}
      {!action &&
        (!isNew || (retail && wholesale && name && initialGrams !== null)) && (
          <p className="rp-form-error" role="alert">
            {t(
              "Enter a rice name, prices and a sack weight above zero, and a valid low-stock amount.",
            )}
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
        {pending ? t("Saving…") : isNew ? t("Add Variety") : t("Save Changes")}
      </button>
    </form>
  );
}

function Customer({
  state,
  name,
  submit,
  edit,
  cancelEntry,
}: {
  state: State;
  name: string;
  submit: Submit;
  edit: () => void;
  cancelEntry: CancelEntry;
}) {
  const [payment, setPayment] = useState("");
  const [method, setMethod] = useState<Method>("Cash");
  const details = account(state, name);
  const { save, pending, error } = useSubmit(submit);
  const purchases = state.sales.filter((s) => !s.voided && s.customer === name);
  const owed = balance(state, name);
  const history = state.payments
    .filter((entry) => entry.customer === name && !entry.reverses)
    .sort((a, b) => b.at - a.at);
  const live = new Set(livePayments(state.payments).map((entry) => entry.id));
  const amount = fixed(payment, 2);
  const valid = amount !== null && amount > 0 && amount <= owed;

  return (
    <div className="rp-form">
      <p className="print-only">
        <strong>{state.shop?.name}</strong>
        <br />
        {t("Credit statement")} · {stamp(Date.now())}
      </p>
      <h2>{name}</h2>
      <p className="rp-form-subtitle">
        {details.profile?.phone ?? t("No phone saved")}
        {details.profile?.limit
          ? ` · ${t("Limit")} ${money(details.profile.limit)}`
          : ""}
        {details.profile?.terms
          ? ` · ${t("Pay within")} ${days(details.profile.terms)}`
          : ""}
      </p>
      {details.overdue && (
        <p className="rp-form-error" role="status">
          {tr("{time} late", { time: days(details.late) })}
        </p>
      )}
      <div className="rp-form-total">
        <span>{t("Unpaid balance")}</span>
        <strong>{money(owed)}</strong>
      </div>
      {owed > 0 && (
        <form
          className="rp-form no-print"
          onSubmit={(event) =>
            void save(
              event,
              valid
                ? {
                    type: "pay",
                    customer: name,
                    amount,
                    ...(method !== "Cash" ? { method } : {}),
                  }
                : null,
            )
          }
        >
          <DemoFill
            fill={() => {
              setPayment((Math.min(owed, 50_000) / 100).toFixed(2));
              setMethod("Cash");
            }}
          />
          <label>
            {t("Payment Amount")}
            <input
              required
              inputMode="decimal"
              placeholder="₱0.00"
              value={payment}
              onChange={(event) => setPayment(event.target.value)}
            />
          </label>
          <label>
            {t("Paid by")}
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as Method)}
            >
              {methods.map((m) => (
                <option key={m} value={m}>
                  {t(m)}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn secondary"
            type="button"
            disabled={pending}
            onClick={() => setPayment((owed / 100).toFixed(2))}
          >
            {t("Pay Full Balance")}
          </button>
          {payment && !valid && (
            <p className="rp-form-error" role="alert">
              {amount !== null && amount > owed
                ? t("The payment is larger than the unpaid balance.")
                : t("Enter a valid amount above zero.")}
            </p>
          )}
          {valid && (
            <p className="rp-form-hint">
              {tr("Balance after payment {amount}", {
                amount: money(owed - amount),
              })}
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
            {pending ? t("Recording…") : t("Record Payment")}
          </button>
          {!payment && (
            <p className="rp-form-hint">{t("Enter an amount to continue.")}</p>
          )}
        </form>
      )}
      <section aria-labelledby="rp-payment-history">
        <h3 id="rp-payment-history">{t("Payment History")}</h3>
        {history.length ? (
          <ul className="rp-form-history">
            {history.map((entry) => (
              <li key={entry.id} className={live.has(entry.id) ? "" : "off"}>
                <time dateTime={new Date(entry.at).toISOString()}>
                  {stamp(entry.at)}
                </time>
                <strong>
                  {money(entry.amount)}
                  {entry.method ? <small>{t(entry.method)}</small> : null}
                  {live.has(entry.id) ? null : <small>{t("Cancelled")}</small>}
                </strong>
                {live.has(entry.id) && (
                  <button
                    type="button"
                    className="link small no-print"
                    aria-label={tr("Cancel {entry}", {
                      entry: `${t("payment")} ${money(entry.amount)}`,
                    })}
                    onClick={() =>
                      cancelEntry(
                        { type: "voidPayment", id: entry.id },
                        `${name} · ${t("payment")} ${money(entry.amount)}`,
                      )
                    }
                  >
                    {t("Cancel")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rp-form-hint">{t("No payments recorded yet.")}</p>
        )}
      </section>
      <section aria-labelledby="rp-credit-history">
        <h3 id="rp-credit-history">{t("Credit Purchases")}</h3>
        {purchases.length ? (
          <ul className="rp-form-history">
            {purchases.map((sale) => (
              <li key={sale.id}>
                <span>
                  {sale.lines.map((l) => l.name).join(", ")}
                  <small>{stamp(sale.at)}</small>
                </span>
                <strong>
                  {money(sale.total)}
                  {sale.cash ? (
                    <small>
                      {t("Down")} {money(sale.cash)}
                    </small>
                  ) : null}
                </strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rp-form-hint">{t("No credit purchases yet.")}</p>
        )}
      </section>
      <div className="receipt-tools no-print">
        <button type="button" className="btn secondary" onClick={edit}>
          <Pencil size={18} />
          {t("Edit Details")}
        </button>
        <button
          type="button"
          className="btn secondary"
          onClick={() => window.print()}
        >
          <Printer size={18} />
          {t("Print Statement")}
        </button>
        {owed === 0 && (
          <button
            type="button"
            className="btn secondary wide"
            disabled={pending}
            onClick={() => void submit({ type: "removeCustomer", name })}
          >
            <UserMinus size={18} />
            {t("Remove Customer")}
          </button>
        )}
      </div>
      {owed === 0 && (
        <p className="rp-form-hint no-print">
          {t(
            "Removing hides the customer from the list. Receipts stay, and adding the same name brings the customer back.",
          )}
        </p>
      )}
    </div>
  );
}

function CustomerProfile({
  state,
  name,
  submit,
}: {
  state: State;
  name: string;
  submit: Submit;
}) {
  const isNew = !name;
  const current = state.profiles?.find((p) => p.name === name);
  const [customer, setCustomer] = useState(name);
  const [phone, setPhone] = useState(current?.phone ?? "");
  const [limit, setLimit] = useState(
    current?.limit ? (current.limit / 100).toFixed(2) : "",
  );
  const [terms, setTerms] = useState(
    current?.terms ? String(current.terms) : "",
  );
  const { save, pending, error } = useSubmit(submit);
  const limitCents = limit ? fixed(limit, 2) : undefined;
  const termDays = terms ? fixed(terms, 0) : undefined;
  const action: Action | null =
    customer.trim() && limitCents !== null && termDays !== null
      ? {
          type: "profile",
          isNew,
          profile: {
            name: customer,
            ...(phone.trim() ? { phone } : {}),
            ...(limitCents ? { limit: limitCents } : {}),
            ...(termDays ? { terms: termDays } : {}),
          },
        }
      : null;
  return (
    <form className="rp-form" onSubmit={(e) => void save(e, action)}>
      <h2>{isNew ? t("Add Customer") : t("Customer Details")}</h2>
      <DemoFill
        fill={() => {
          if (isNew) setCustomer(sampleCustomer(state));
          setPhone("0900 000 0004");
          setLimit("3000");
          setTerms("15");
        }}
      />
      <label>
        {t("Customer name")}
        <input
          required
          maxLength={60}
          disabled={!isNew}
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
        />
      </label>
      <label>
        {t("Phone (optional)")}
        <input
          inputMode="tel"
          maxLength={20}
          placeholder="0917 123 4567"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <div className="rp-form-pair">
        <label>
          {t("Credit limit (₱)")}
          <input
            inputMode="decimal"
            placeholder={t("No limit")}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
        </label>
        <label>
          {t("Pay within (days)")}
          <input
            inputMode="numeric"
            placeholder={t("e.g. 15")}
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
          />
        </label>
      </div>
      {(limitCents === null || termDays === null) && (
        <p className="rp-form-error" role="alert">
          {t("Use whole numbers for days and pesos for the limit.")}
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
        {pending ? t("Saving…") : isNew ? t("Add Customer") : t("Save Changes")}
      </button>
    </form>
  );
}

function ExpenseForm({ submit }: { submit: Submit }) {
  const [category, setCategory] = useState(expenseCategories[0]);
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const cents = fixed(amount, 2);
  const { save, pending, error } = useSubmit(submit);
  const action: Action | null =
    cents && cents > 0
      ? {
          type: "expense",
          category,
          amount: cents,
          ...(note.trim() ? { note } : {}),
        }
      : null;
  return (
    <form className="rp-form" onSubmit={(e) => void save(e, action)}>
      <h2>{t("Add Expense")}</h2>
      <DemoFill
        fill={() => {
          const sample =
            sampleExpenses[turn("expense") % sampleExpenses.length];
          setCategory(sample.category);
          setAmount(sample.amount);
          setNote(sample.note);
        }}
      />
      <p className="rp-form-subtitle">
        {t("Paid from the cash drawer today.")}
      </p>
      <div className="rp-form-pair">
        <label>
          {t("Category")}
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {expenseCategories.map((c) => (
              <option key={c} value={c}>
                {t(c)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Amount (₱)")}
          <input
            required
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
      </div>
      <label>
        {t("Note (optional)")}
        <input
          maxLength={120}
          placeholder={t("e.g. Tricycle hauling")}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {amount && !action && (
        <p className="rp-form-error" role="alert">
          {t("Enter an amount above zero, such as 150 or 150.50.")}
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
        {pending ? t("Saving…") : t("Save Expense")}
      </button>
    </form>
  );
}

function CloseDay({ state, submit }: { state: State; submit: Submit }) {
  const today = day(Date.now());
  const flow = drawer(state, today);
  const last = state.closings?.find((c) => c.day < today && !c.voidedAt);
  const [opening, setOpening] = useState(
    last ? (last.counted / 100).toFixed(2) : "",
  );
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const openCents = fixed(opening || "0", 2);
  const countCents = fixed(counted, 2);
  const expected =
    openCents === null
      ? null
      : openCents + flow.cash - flow.expenses - flow.supplies;
  const difference =
    expected !== null && countCents !== null ? countCents - expected : null;
  const { save, pending, error } = useSubmit(submit);
  const action: Action | null =
    openCents !== null && countCents !== null
      ? {
          type: "close",
          day: today,
          opening: openCents,
          counted: countCents,
          ...(note.trim() ? { note } : {}),
        }
      : null;
  return (
    <form className="rp-form" onSubmit={(e) => void save(e, action)}>
      <h2>{t("Close Today")}</h2>
      <DemoFill
        fill={() => {
          const start = openCents ?? 0;
          const due = start + flow.cash - flow.expenses - flow.supplies;
          // The first tap shows a shortage, the next one a balanced drawer.
          const short = turn("close") % 2 === 0 && due >= 2_000;
          setOpening((start / 100).toFixed(2));
          setCounted((Math.max(0, due - (short ? 2_000 : 0)) / 100).toFixed(2));
          return short ? t("Drawer is ₱20 short") : t("Drawer is balanced");
        }}
      />
      <p className="rp-form-subtitle">
        {t("Count the cash drawer and compare it with the records.")}
      </p>
      <label>
        {t("Starting cash (₱)")}
        <input
          inputMode="decimal"
          placeholder="0.00"
          value={opening}
          onChange={(e) => setOpening(e.target.value)}
        />
      </label>
      <ul className="rp-form-history">
        <li>
          <span>{t("Cash sales, down payments and cash collections")}</span>
          <strong>+{money(flow.cash)}</strong>
        </li>
        <li>
          <span>{t("Expenses paid from the drawer")}</span>
          <strong>−{money(flow.expenses)}</strong>
        </li>
        {flow.supplies > 0 && (
          <li>
            <span>{t("Rice deliveries paid from the drawer")}</span>
            <strong>−{money(flow.supplies)}</strong>
          </li>
        )}
        <li>
          <span>{t("GCash and Maya (not in drawer)")}</span>
          <strong>{money(flow.wallet)}</strong>
        </li>
      </ul>
      <div className="rp-form-total">
        <span>{t("Expected in drawer")}</span>
        <strong>{expected === null ? "—" : money(expected)}</strong>
      </div>
      <label>
        {t("Counted cash (₱)")}
        <input
          required
          inputMode="decimal"
          placeholder="0.00"
          value={counted}
          onChange={(e) => setCounted(e.target.value)}
        />
      </label>
      {difference !== null && (
        <p
          className={difference === 0 ? "rp-form-hint" : "rp-form-error"}
          role="status"
        >
          {difference === 0
            ? t("Drawer matches the records.")
            : difference < 0
              ? `${t("Short by")} ${money(-difference)}`
              : `${t("Over by")} ${money(difference)}`}
        </p>
      )}
      <label>
        {t("Note (optional)")}
        <input
          maxLength={150}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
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
        {pending ? t("Saving…") : t("Save Closing")}
      </button>
      {!counted && (
        <p className="rp-form-hint">
          {t("Enter the counted cash to continue.")}
        </p>
      )}
    </form>
  );
}

export default function Forms({
  state,
  form,
  submit,
  open,
  owner,
  cancelEntry,
}: {
  state: State;
  form: Form;
  submit: Submit;
  open: (form: Form) => void;
  /** False while the owner PIN is on and locked: cost stays hidden. */
  owner: boolean;
  cancelEntry: CancelEntry;
}) {
  if (form.kind === "customer")
    return (
      <Customer
        key={form.id}
        state={state}
        name={form.id}
        submit={submit}
        edit={() => open({ kind: "profile", id: form.id })}
        cancelEntry={cancelEntry}
      />
    );
  if (form.kind === "profile")
    return (
      <CustomerProfile
        key={form.id}
        state={state}
        name={form.id}
        submit={submit}
      />
    );
  if (form.kind === "expense") return <ExpenseForm submit={submit} />;
  if (form.kind === "close") return <CloseDay state={state} submit={submit} />;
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
        state={state}
        submit={submit}
      />
    );
  const rice = state.rice.find((entry) => entry.id === form.id);
  if (!rice)
    return <p role="alert">{t("This rice variety is unavailable.")}</p>;
  if (form.kind === "archive" || form.kind === "restoreRice") {
    const archive = form.kind === "archive";
    return (
      <div className="rp-form">
        <h2>
          {tr(archive ? "Archive {name}?" : "Restore {name}?", {
            name: rice.name,
          })}
        </h2>
        <p>
          {archive
            ? t(
                "This removes the variety from checkout. Receipts and stock history stay available. You can restore it later.",
              )
            : t(
                "Return this variety to Stock and add a delivery before selling it.",
              )}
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
          {archive ? t("Archive Variety") : t("Restore Variety")}
        </button>
      </div>
    );
  }
  return form.kind === "edit" ? (
    <EditRice key={form.id} rice={rice} state={state} submit={submit} />
  ) : (
    <Delivery
      owner={owner}
      remove={form.kind === "removeStock"}
      key={form.id}
      rice={rice}
      submit={submit}
    />
  );
}
