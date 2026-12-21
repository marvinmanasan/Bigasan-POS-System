import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Banknote,
  Check,
  ChevronDown,
  Coins,
  Minus,
  Plus,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
import { kg, money } from "./format";
import {
  findCustomer,
  line,
  type Action,
  type Line,
  type State,
  type Unit,
} from "./ledger";
import "./checkout.css";

type Props = {
  state: State;
  save: (action: Action) => Promise<void>;
  back: () => void;
  onDirty?: (dirty: boolean) => void;
};
type Item = { riceId: string; unit: Unit; qty: number };
const units: Unit[] = ["Kilo", "Gantang", "Sack"];

function cents(value: string) {
  if (!/^\d+(\.\d{0,2})?$/.test(value)) return null;
  const [pesos, fraction = ""] = value.split(".");
  const amount = Number(pesos) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(amount) ? amount : null;
}

export default function Checkout({ state, save, back, onDirty }: Props) {
  const [wholesale, setWholesale] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [riceId, setRiceId] = useState("");
  const [unit, setUnit] = useState<Unit>("Kilo");
  const [qty, setQty] = useState("1");
  const [credit, setCredit] = useState(false);
  const [cash, setCash] = useState("");
  const [customerChoice, setCustomerChoice] = useState("");
  const [newName, setNewName] = useState("");
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const firstRiceButton = useRef<HTMLButtonElement>(null);
  const rice = state.rice.find((entry) => entry.id === riceId);
  const dirty = !!(riceId || items.length || cash || customerChoice || newName);

  useEffect(() => {
    onDirty?.(dirty || saving);
    return () => onDirty?.(false);
  }, [dirty, saving, onDirty]);

  useEffect(() => {
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);

  const pendingItem = rice ? { riceId, unit, qty: Number(qty) } : null;
  const requested = pendingItem ? [...items, pendingItem] : items;
  const lines: Line[] = [];
  let itemError = "";
  for (const item of requested) {
    try {
      const variety = state.rice.find((entry) => entry.id === item.riceId);
      if (!variety) throw new Error("Choose another rice variety.");
      const quoted = line(variety, item.unit, item.qty, wholesale);
      const alreadyRequested = lines
        .filter((entry) => entry.riceId === quoted.riceId)
        .reduce((sum, entry) => sum + entry.grams, 0);
      if (alreadyRequested + quoted.grams > variety.stock) {
        throw new Error(
          `Only ${kg(variety.stock)} of ${variety.name} available.`,
        );
      }
      lines.push(quoted);
    } catch (reason) {
      itemError =
        reason instanceof Error
          ? reason.message
          : "Check your rice and quantity.";
      break;
    }
  }
  const total = lines.reduce((sum, entry) => sum + entry.total, 0);
  const cashAmount = cents(cash);
  const change =
    cashAmount !== null && cashAmount >= total ? cashAmount - total : null;
  const customer = addingCustomer ? newName.trim() : customerChoice;
  const validOrder = lines.length > 0 && !itemError;
  const duplicate = credit && addingCustomer && findCustomer(state, customer);
  const ready =
    validOrder && (credit ? !!customer && !duplicate : change !== null);
  const canAdd = !!pendingItem && !itemError;
  const currentLine = canAdd ? lines.at(-1) : undefined;

  function addAnother() {
    if (!pendingItem || !canAdd) return;
    setItems([...items, pendingItem]);
    setRiceId("");
    setUnit("Kilo");
    setQty("1");
    setError("");
    firstRiceButton.current?.focus();
  }

  function removeLine(index: number) {
    setError("");
    if (index < items.length) {
      setItems(items.filter((_, itemIndex) => itemIndex !== index));
    } else {
      setRiceId("");
      setQty("1");
    }
  }

  function goBack() {
    if (saveLock.current) return;
    if (dirty) dialog.current?.showModal();
    else back();
  }

  async function complete() {
    if (!ready || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError("");
    try {
      await save({
        type: "sale",
        lines,
        cash: credit ? 0 : (cashAmount ?? 0),
        customer: credit ? customer : null,
        newCustomer: credit && addingCustomer,
        wholesale,
      });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save the sale. Try again.",
      );
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="co-page" aria-labelledby="co-heading">
      <header className="co-header">
        <button
          type="button"
          className="co-back"
          onClick={goBack}
          disabled={saving}
        >
          <ArrowLeft size={18} aria-hidden="true" /> Back
        </button>
        <h1 id="co-heading">Sell Rice</h1>
      </header>
      <div className="co-layout">
        <section className="co-card co-picker" aria-labelledby="co-rice-label">
          <div className="co-card-top">
            <h2 id="co-rice-label">Choose Rice</h2>
            <div className="co-switch" role="group" aria-label="Price type">
              <button
                type="button"
                aria-pressed={!wholesale}
                onClick={() => setWholesale(false)}
              >
                Retail
              </button>
              <button
                type="button"
                aria-pressed={wholesale}
                onClick={() => setWholesale(true)}
              >
                Wholesale
              </button>
            </div>
          </div>
          {state.rice.length ? (
            <div
              className="co-varieties"
              role="group"
              aria-label="Rice variety"
            >
              {state.rice.map((entry, index) => (
                <button
                  type="button"
                  className="co-variety"
                  key={entry.id}
                  ref={index === 0 ? firstRiceButton : undefined}
                  disabled={entry.stock <= 0}
                  aria-pressed={riceId === entry.id}
                  onClick={() => {
                    setRiceId(entry.id);
                    setError("");
                  }}
                >
                  <span className="co-variety-info">
                    <strong>{entry.name}</strong>
                    <span>
                      {money(wholesale ? entry.wholesale : entry.retail)} / kg
                    </span>
                    <small>
                      {entry.stock > 0
                        ? `${kg(entry.stock)} left`
                        : "Out of stock"}
                    </small>
                  </span>
                  {riceId === entry.id && (
                    <Check
                      className="co-selected"
                      size={17}
                      aria-hidden="true"
                    />
                  )}
                </button>
              ))}
            </div>
          ) : (
            <p className="co-muted">Add rice in Stock to start selling.</p>
          )}

          <div className="co-measure">
            <fieldset className="co-field">
              <legend>Unit</legend>
              <div className="co-unit-options">
                {units.map((option) => (
                  <button
                    type="button"
                    className="co-unit"
                    key={option}
                    aria-pressed={unit === option}
                    onClick={() => setUnit(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <p className="co-help">
                {unit === "Gantang"
                  ? "1 gantang = 2.25 kg"
                  : unit === "Sack" && rice
                    ? `1 sack = ${kg(rice.sack)}`
                    : "\u00a0"}
              </p>
            </fieldset>
            <div className="co-field">
              <label htmlFor="co-quantity">Quantity</label>
              <div className="co-stepper">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={Number(qty) <= 1}
                  onClick={() => setQty(String(Number(qty) - 1))}
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
                <input
                  id="co-quantity"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={qty}
                  onChange={(event) => setQty(event.target.value)}
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() =>
                    setQty(
                      String(Math.round((Number(qty) + 1) * 1000000) / 1000000),
                    )
                  }
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
              {currentLine && (
                <p className="co-help">
                  {kg(currentLine.grams)} · {money(currentLine.total)}
                </p>
              )}
            </div>
          </div>
          {itemError && (
            <p className="co-error" role="alert">
              {itemError}
            </p>
          )}
          <button
            type="button"
            className="co-add"
            onClick={addAnother}
            disabled={!canAdd}
          >
            <Plus size={18} aria-hidden="true" /> Add Another Rice
          </button>
        </section>

        <section
          className="co-card co-summary"
          aria-labelledby="co-summary-label"
        >
          <div className="co-card-top">
            <h2 id="co-summary-label">Your Sale</h2>
          </div>
          {lines.length ? (
            <ul className="co-lines" aria-label="Rice in this sale">
              {lines.map((entry, index) => (
                <li key={index}>
                  <span>
                    <strong>{entry.name}</strong>
                    <small>
                      {entry.qty} {entry.unit.toLowerCase()} · {kg(entry.grams)}
                    </small>
                  </span>
                  <strong>{money(entry.total)}</strong>
                  <button
                    type="button"
                    className="co-remove"
                    aria-label={`Remove ${entry.name} from sale`}
                    onClick={() => removeLine(index)}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="co-empty">
              <ShoppingBag size={19} aria-hidden="true" /> Choose rice to see
              your total.
            </p>
          )}
          <div className="co-total">
            <span>Total</span>
            <strong>{itemError ? "—" : money(total)}</strong>
          </div>
          <div className="co-payment">
            <div className="co-switch" role="group" aria-label="Payment type">
              <button
                type="button"
                aria-pressed={!credit}
                onClick={() => {
                  setCredit(false);
                  setError("");
                }}
              >
                <Banknote size={18} aria-hidden="true" /> Cash
              </button>
              <button
                type="button"
                aria-pressed={credit}
                onClick={() => {
                  setCredit(true);
                  setError("");
                }}
              >
                <UserRound size={18} aria-hidden="true" /> Credit
              </button>
            </div>
            {credit ? (
              <div className="co-field">
                {addingCustomer ? (
                  <>
                    <label htmlFor="co-customer-name">
                      Fictional customer name
                    </label>
                    <input
                      id="co-customer-name"
                      maxLength={60}
                      value={newName}
                      onChange={(event) => setNewName(event.target.value)}
                      placeholder="Enter a name"
                      aria-invalid={!!duplicate}
                      aria-describedby={
                        duplicate ? "duplicate-name" : undefined
                      }
                    />
                    {duplicate && (
                      <p className="co-error" role="alert" id="duplicate-name">
                        {duplicate} already exists. Choose the existing customer
                        or add an initial for someone else.
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <label htmlFor="co-customer">Customer</label>
                    <div className="co-select">
                      <select
                        id="co-customer"
                        value={customerChoice}
                        onChange={(event) =>
                          setCustomerChoice(event.target.value)
                        }
                      >
                        <option value="">Choose a customer</option>
                        {state.customers.map((entry) => (
                          <option key={entry}>{entry}</option>
                        ))}
                      </select>
                      <ChevronDown size={17} aria-hidden="true" />
                    </div>
                  </>
                )}
                <button
                  type="button"
                  className="co-link"
                  onClick={() => setAddingCustomer(!addingCustomer)}
                >
                  {addingCustomer
                    ? "Choose existing customer"
                    : "Add fictional customer"}
                </button>
                <div className="co-change">
                  <span>Added to credit</span>
                  <strong>{validOrder ? money(total) : "—"}</strong>
                </div>
              </div>
            ) : (
              <div className="co-field">
                <label htmlFor="co-cash">Cash received</label>
                <div className="co-cash-input">
                  <span aria-hidden="true">₱</span>
                  <input
                    id="co-cash"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={cash}
                    onChange={(event) => setCash(event.target.value)}
                  />
                </div>
                <div className="co-quick">
                  <button
                    type="button"
                    disabled={!validOrder}
                    onClick={() => setCash((total / 100).toFixed(2))}
                  >
                    Exact amount
                  </button>
                  {[500, 1000].map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      disabled={!validOrder || total > amount * 100}
                      onClick={() => setCash(String(amount))}
                    >
                      {amount === 500 ? "₱500" : "₱1,000"}
                    </button>
                  ))}
                </div>
                {cash && cashAmount === null && (
                  <p className="co-error" role="alert">
                    Enter a valid peso amount, such as 500 or 500.50.
                  </p>
                )}
                {validOrder && cashAmount !== null && change === null && (
                  <p className="co-error" role="alert">
                    {money(total - cashAmount)} more needed.
                  </p>
                )}
                <div className="co-change">
                  <span>
                    <Coins size={16} aria-hidden="true" /> Change
                  </span>
                  <strong>
                    {!validOrder || change === null ? "—" : money(change)}
                  </strong>
                </div>
              </div>
            )}
          </div>
          {error && (
            <p className="co-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="co-complete"
            disabled={!ready || saving}
            onClick={complete}
          >
            <Check size={20} aria-hidden="true" />{" "}
            {saving ? "Saving sale…" : "Complete Sale"}
          </button>
        </section>
      </div>
      <div className="co-mobile-pay">
        <div>
          <small>Total</small>
          <b>{money(total)}</b>
        </div>
        <button
          type="button"
          className="btn primary"
          disabled={!validOrder || saving}
          onClick={() => {
            if (ready) void complete();
            else
              document
                .querySelector(".co-summary")
                ?.scrollIntoView({ block: "end" });
          }}
        >
          {saving ? "Saving…" : ready ? "Complete Sale" : "Payment"}
        </button>
      </div>
      <dialog className="co-dialog" ref={dialog} aria-labelledby="co-discard">
        <h2 id="co-discard">Cancel this sale?</h2>
        <p>Your current selections will be cleared.</p>
        <div>
          <button
            type="button"
            className="co-add"
            onClick={() => dialog.current?.close()}
          >
            Keep selling
          </button>
          <button type="button" className="co-discard" onClick={back}>
            Cancel sale
          </button>
        </div>
      </dialog>
    </section>
  );
}
