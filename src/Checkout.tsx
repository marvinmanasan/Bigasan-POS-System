import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  ArrowLeft,
  Banknote,
  Calculator,
  Check,
  ChevronDown,
  Coins,
  Delete,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  UserRound,
  X,
} from "lucide-react";
import DemoFill from "./DemoFill";
import { sampleSale, turn } from "./demoData";
import { kg, money } from "./format";
import { explain, t, tr, unitText } from "./i18n";
import {
  account,
  activeCustomers,
  findCustomer,
  line,
  methods,
  problem,
  seniorDiscount,
  type Method,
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
  /** Runs an owner-only step, after the PIN when it is on. */
  approve: (then: () => void) => void;
};
type Item = { riceId: string; unit: Unit; qty: number };
const units: Unit[] = ["Kilo", "Gantang", "Sack", "Peso"];
const shortcuts = {
  weight: [0.25, 0.5, 1, 2, 5, 10],
  pesos: [20, 50, 100, 200, 500],
};
const keypadPreference = "bigasan-pos.checkout-keypad";
type KeypadTarget = "quantity" | "cash";

function keypadPreferred() {
  try {
    return localStorage.getItem(keypadPreference) === "on";
  } catch {
    return false;
  }
}

function Keypad({
  target,
  value,
  input,
  onChange,
  onDone,
}: {
  target: KeypadTarget;
  value: string;
  input: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onDone: () => void;
}) {
  const pad = useRef<HTMLElement>(null);
  const nextCaret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (nextCaret.current === null) return;
    input.current?.setSelectionRange(nextCaret.current, nextCaret.current);
    nextCaret.current = null;
  }, [input, value]);
  useEffect(() => {
    pad.current?.scrollIntoView({ block: "nearest" });
  }, [target]);
  const label = t(
    target === "quantity" ? "Quantity keypad" : "Cash received keypad",
  );
  function edit(key: string, backspace = false) {
    const field = input.current;
    if (!field) return;
    const end = field.selectionEnd ?? value.length;
    let start = field.selectionStart ?? end;
    if (backspace && start === end) start = Math.max(0, start - 1);
    let next = value.slice(0, start) + key + value.slice(end);
    let caret = start + key.length;
    if (next.startsWith(".") && !backspace) {
      next = "0" + next;
      caret++;
    }
    const allowed =
      target === "cash" ? /^\d{1,13}(\.\d{0,2})?$/ : /^\d{1,13}(\.\d{0,6})?$/;
    if (!backspace && !allowed.test(next)) return;
    if (next === value) field.setSelectionRange(caret, caret);
    else {
      nextCaret.current = caret;
      onChange(next);
    }
  }

  return (
    <section ref={pad} className="co-keypad" aria-label={label}>
      <div className="co-keypad-heading">
        <strong>{label}</strong>
        <button type="button" onClick={onDone}>
          {t("Done")}
        </button>
      </div>
      <div className="co-keypad-grid">
        {["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0"].map((key) => (
          <button
            key={key}
            type="button"
            aria-label={key === "." ? t("Decimal point") : key}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => edit(key)}
          >
            {key}
          </button>
        ))}
        <button
          type="button"
          aria-label={t("Backspace")}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => edit("", true)}
        >
          <Delete size={19} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="co-keypad-clear"
          onClick={() => onChange("")}
        >
          {t("Clear")}
        </button>
      </div>
    </section>
  );
}

function cents(value: string) {
  if (!/^\d+(\.\d{0,2})?$/.test(value)) return null;
  const [pesos, fraction = ""] = value.split(".");
  const amount = Number(pesos) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(amount) ? amount : null;
}

/** The number of a step. It turns into a check once the step is complete. */
function Step({ n, done }: { n: number; done: boolean }) {
  return (
    <span className={"co-step" + (done ? " done" : "")} aria-hidden="true">
      {done ? <Check size={16} /> : n}
    </span>
  );
}

export default function Checkout({
  state,
  save,
  back,
  onDirty,
  approve,
}: Props) {
  const [wholesale, setWholesale] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [riceId, setRiceId] = useState("");
  const [unit, setUnit] = useState<Unit>("Kilo");
  const [qty, setQty] = useState("");
  const [pay, setPay] = useState<Method | "Credit">("Cash");
  const credit = pay === "Credit";
  const wallet = pay === "GCash" || pay === "Maya";
  const [reference, setReference] = useState("");
  const [discountText, setDiscountText] = useState("");
  const [discountKind, setDiscountKind] = useState<"plain" | "senior">();
  const senior = discountKind === "senior";
  const [seniorId, setSeniorId] = useState("");
  // Null follows 5% of the sale until someone types another amount.
  const [seniorText, setSeniorText] = useState<string | null>(null);
  const [downText, setDownText] = useState("");
  const [downMethod, setDownMethod] = useState<Method>("Cash");
  const [downReference, setDownReference] = useState("");
  const [tender, setTender] = useState<{ cash: string; exactTotal?: number }>({
    cash: "",
  });
  function setCash(cash: string) {
    setTender({ cash });
  }
  const [customerChoice, setCustomerChoice] = useState("");
  const [newName, setNewName] = useState("");
  // A new shop has nobody to choose from yet.
  const [addingCustomer, setAddingCustomer] = useState(
    () => !activeCustomers(state).length,
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [keypad, setKeypad] = useState(keypadPreferred);
  const [keypadTarget, setKeypadTarget] = useState<KeypadTarget | null>(null);
  const [find, setFind] = useState("");
  const searchable = state.rice.length > 8;
  const shown = searchable
    ? state.rice.filter((entry) =>
        entry.name.toLowerCase().includes(find.trim().toLowerCase()),
      )
    : state.rice;
  const lastTarget = useRef<KeypadTarget>("quantity");
  const quantityInput = useRef<HTMLInputElement>(null);
  const findInput = useRef<HTMLInputElement>(null);
  const cashInput = useRef<HTMLInputElement>(null);
  const saveLock = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const riceHeading = useRef<HTMLHeadingElement>(null);
  const varietyGroup = useRef<HTMLDivElement>(null);
  const rice = state.rice.find((entry) => entry.id === riceId);
  const dirty = !!(
    riceId ||
    qty ||
    items.length ||
    tender.cash ||
    customerChoice ||
    newName ||
    discountText ||
    seniorId ||
    downText ||
    reference
  );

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

  const malformed =
    !!qty && qty !== "." && !/^(?:\d{1,13}(?:\.\d{0,6})?|\.\d{1,6})$/.test(qty);
  // "." and "0." are the start of a number like 0.25, not a mistake.
  const partial = qty === "." || (!malformed && !Number(qty));
  const pendingItem =
    rice && !partial && !malformed ? { riceId, unit, qty: Number(qty) } : null;
  const requested = pendingItem ? [...items, pendingItem] : items;
  const lines: Line[] = [];
  let itemError = malformed
    ? t("Enter a quantity like 2.5 using a decimal point.")
    : !partial && !rice
      ? t("Choose rice for this quantity.")
      : "";
  for (const item of requested) {
    try {
      const variety = state.rice.find((entry) => entry.id === item.riceId);
      if (!variety) throw new Error("Choose another rice variety.");
      const quoted = line(variety, item.unit, item.qty, wholesale);
      const alreadyRequested = lines
        .filter((entry) => entry.riceId === quoted.riceId)
        .reduce((sum, entry) => sum + entry.grams, 0);
      if (alreadyRequested + quoted.grams > variety.stock) {
        throw problem("Only {amount} of {name} available.", {
          amount: kg(variety.stock),
          name: variety.name,
        });
      }
      lines.push(quoted);
    } catch (reason) {
      itemError = explain(reason, "Check your rice and quantity.");
      break;
    }
  }
  const subtotal = lines.reduce((sum, entry) => sum + entry.total, 0);
  const seniorMost = seniorDiscount(subtotal);
  const discountEntry = !senior
    ? discountText
    : (seniorText ?? (seniorMost / 100).toFixed(2));
  const discountValue = discountEntry ? cents(discountEntry) : 0;
  const discountError =
    discountValue === null
      ? t("Enter the discount in pesos, such as 20 or 20.50.")
      : lines.length && senior && (!discountValue || discountValue > seniorMost)
        ? tr("The Senior/PWD discount on this sale is up to {amount}.", {
            amount: money(seniorMost),
          })
        : lines.length && discountValue >= subtotal
          ? t("The discount must be less than the sale total.")
          : "";
  const discount = discountError ? 0 : (discountValue ?? 0);
  const total = subtotal - discount;
  const confirmCash =
    tender.exactTotal !== undefined && tender.exactTotal !== total;
  const cash = confirmCash ? "" : tender.cash;
  const cashAmount = cents(cash);
  const change =
    cashAmount !== null && cashAmount >= total ? cashAmount - total : null;
  const customer = addingCustomer ? newName.trim() : customerChoice;
  const validOrder =
    lines.length > 0 &&
    !itemError &&
    !discountError &&
    (!rice || !!pendingItem);
  const customers = activeCustomers(state);
  const match = credit && addingCustomer && findCustomer(state, customer);
  const duplicate = match && customers.includes(match) ? match : "";
  const down = downText ? cents(downText) : 0;
  const downError =
    down === null
      ? t("Enter the down payment in pesos.")
      : validOrder && down >= total
        ? t(
            "A down payment must be less than the total. Choose Cash, GCash or Maya for full payment.",
          )
        : "";
  const owedNow = total - (downError ? 0 : (down ?? 0));
  const known = credit && !addingCustomer && customer;
  const customerAccount = known ? account(state, customer) : null;
  const overLimit =
    customerAccount?.profile?.limit &&
    customerAccount.due + owedNow > customerAccount.profile.limit
      ? customerAccount.profile.limit
      : 0;
  const needsId = senior && !seniorId.trim();
  const ready =
    validOrder &&
    !needsId &&
    (credit
      ? !!customer && !duplicate && !downError
      : wallet
        ? reference.trim().length <= 40
        : change !== null);
  // Say why Complete Sale is not ready yet, instead of a silent grey button.
  const blocker = ready
    ? ""
    : !lines.length && !itemError
      ? rice
        ? t("Type or tap a quantity")
        : t("Choose rice to start.")
      : itemError || discountError || downError || duplicate
        ? t("Fix the message above to continue.")
        : needsId
          ? t("Enter the Senior or PWD ID number.")
          : credit
            ? t("Choose or add a customer.")
            : wallet
              ? t("Keep the reference under 40 characters.")
              : cashAmount !== null && change === null
                ? t("Cash received is less than the total.")
                : t("Enter the cash received.");
  const pesos = unit === "Peso";
  const canAdd = !!pendingItem && !itemError;
  const currentLine = canAdd ? lines.at(-1) : undefined;
  const activeTarget =
    keypad && (pay === "Cash" || keypadTarget !== "cash") ? keypadTarget : null;

  function toggleKeypad() {
    const enabled = !keypad;
    setKeypad(enabled);
    const target =
      pay === "Cash" && validOrder ? lastTarget.current : "quantity";
    setKeypadTarget(enabled ? target : null);
    try {
      localStorage.setItem(keypadPreference, enabled ? "on" : "off");
    } catch {
      // The number pad still works if the browser blocks saving preferences.
    }
  }

  function targetKeypad(target: KeypadTarget) {
    lastTarget.current = target;
    if (keypad) setKeypadTarget(target);
  }

  function closeKeypad(target: KeypadTarget) {
    (target === "quantity" ? quantityInput : cashInput).current?.focus();
    setKeypadTarget(null);
  }

  function chooseRice(id: string) {
    setRiceId(id);
    setError("");
  }

  function chooseUnit(next: Unit) {
    // 5 kilos must not turn into 5 pesos.
    if ((unit === "Peso") !== (next === "Peso")) setQty("");
    setUnit(next);
  }

  function chooseWholesale(next: boolean) {
    setWholesale(next);
    // The Senior/PWD discount is for retail sales.
    if (next && senior) closeDiscount();
  }

  function closeDiscount() {
    setDiscountKind(undefined);
    setDiscountText("");
    setSeniorText(null);
    setSeniorId("");
  }

  function adjustQty(amount: number) {
    setQty((previous) => {
      if (malformed) return previous;
      const next = Math.max(
        0,
        Math.round(
          ((previous === "." ? 0 : Number(previous)) + amount) * 1_000_000,
        ) / 1_000_000,
      );
      return next ? String(next) : "";
    });
  }

  function addAnother() {
    setKeypadTarget(null);
    if (!pendingItem || !canAdd) return;
    setItems([...items, pendingItem]);
    setRiceId("");
    setUnit("Kilo");
    setQty("");
    setError("");
    const available = varietyGroup.current?.querySelector<HTMLButtonElement>(
      "button:not(:disabled)",
    );
    (available ?? riceHeading.current)?.focus();
  }

  function removeLine(index: number) {
    setError("");
    if (index < items.length) {
      setItems(items.filter((_, itemIndex) => itemIndex !== index));
    } else {
      setRiceId("");
      setQty("");
    }
  }

  /** Replaces the order with the next example sale. */
  function fillSample() {
    const sample = sampleSale(state, turn("sale"));
    if (!sample) return t("Not enough rice left. Add stock first.");
    const last = sample.items.at(-1)!;
    setWholesale(!!sample.wholesale);
    setItems(sample.items.slice(0, -1));
    setRiceId(last.riceId);
    setUnit(last.unit);
    setQty(String(last.qty));
    closeDiscount();
    if (sample.seniorId) {
      setDiscountKind("senior");
      setSeniorId(sample.seniorId);
    }
    setPay(sample.pay);
    setCash(sample.cash);
    setReference(sample.reference ?? "");
    setAddingCustomer(false);
    setNewName("");
    setCustomerChoice(sample.customer ?? "");
    setDownText(sample.down ?? "");
    setDownMethod("Cash");
    setDownReference("");
    setKeypadTarget(null);
    setFind("");
    setError("");
    return t(sample.name);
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
        cash: credit ? (down ?? 0) : wallet ? total : (cashAmount ?? 0),
        customer: credit ? customer : null,
        newCustomer: credit && addingCustomer,
        wholesale,
        ...(discount ? { discount } : {}),
        ...(discount && senior ? { senior, seniorId } : {}),
        ...(wallet ? { method: pay, reference: reference.trim() } : {}),
        ...(credit && down && downMethod !== "Cash"
          ? { method: downMethod, reference: downReference.trim() }
          : {}),
      });
    } catch (reason) {
      setError(explain(reason, "Could not save the sale. Try again."));
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  // Number keys and Enter work wherever focus is on this screen, even
  // right after arriving from the nav, but never behind an open dialog.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      const typing =
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLTextAreaElement;
      // Enter in Find Rice picks the first match. It never saves the sale.
      if (event.key === "Enter" && event.target === findInput.current) {
        const entry = find.trim() && shown.find((r) => r.stock > 0);
        event.preventDefault();
        if (!entry) return;
        chooseRice(entry.id);
        setFind("");
        quantityInput.current?.focus();
        return;
      }
      // Enter in any field completes a sale that is ready to save.
      if (event.key === "Enter" && typing && ready) {
        event.preventDefault();
        void complete();
        return;
      }
      // With no field in focus, number keys 1 to 9 first pick a rice. Once
      // one is chosen, they type its quantity, so the choice never jumps.
      if (
        !typing &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        /^[1-9]$/.test(event.key)
      ) {
        if (riceId) {
          quantityInput.current?.focus();
          quantityInput.current?.select();
          return;
        }
        const entry = shown[Number(event.key) - 1];
        if (entry && entry.stock > 0) {
          event.preventDefault();
          chooseRice(entry.id);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section
      className="co-page"
      aria-labelledby="co-heading"
      onKeyDown={(event) => {
        if (dialog.current?.open) return;
        if (event.key === "Escape" && activeTarget) {
          event.preventDefault();
          closeKeypad(activeTarget);
          return;
        }
      }}
    >
      <header className="co-header">
        <button
          type="button"
          className="co-back"
          onClick={goBack}
          disabled={saving}
        >
          <ArrowLeft size={18} aria-hidden="true" /> {t("Back")}
        </button>
        <h1 id="co-heading">{t("Sell Rice")}</h1>
        <button
          type="button"
          className="co-keypad-toggle"
          aria-pressed={keypad}
          onClick={toggleKeypad}
        >
          <Calculator size={18} aria-hidden="true" />
          {keypad ? t("Hide Keypad") : t("Show Keypad")}
        </button>
      </header>
      <DemoFill fill={fillSample} />
      <div className="co-layout">
        <section className="co-card co-picker" aria-labelledby="co-rice-label">
          <div className="co-card-top">
            <h2 id="co-rice-label" ref={riceHeading} tabIndex={-1}>
              <Step n={1} done={!!rice || items.length > 0} />
              {t("Choose Rice")}
            </h2>
            <div
              className="co-switch"
              role="group"
              aria-label={t("Price type")}
            >
              <button
                type="button"
                aria-pressed={!wholesale}
                onClick={() => chooseWholesale(false)}
              >
                {t("Retail")}
              </button>
              <button
                type="button"
                aria-pressed={wholesale}
                onClick={() => chooseWholesale(true)}
              >
                {t("Wholesale")}
              </button>
            </div>
          </div>
          {searchable && (
            <input
              type="search"
              className="co-find"
              ref={findInput}
              aria-label={t("Find rice")}
              placeholder={t("Find rice")}
              value={find}
              onChange={(event) => setFind(event.target.value)}
            />
          )}
          {state.rice.length ? (
            <div
              className="co-varieties"
              ref={varietyGroup}
              role="group"
              aria-label={t("Rice variety")}
            >
              {shown.map((entry, index) => (
                <button
                  type="button"
                  className="co-variety"
                  key={entry.id}
                  disabled={entry.stock <= 0}
                  aria-pressed={riceId === entry.id}
                  onClick={() => chooseRice(entry.id)}
                >
                  <span className="co-variety-info">
                    <strong>{entry.name}</strong>
                    <span>
                      {money(wholesale ? entry.wholesale : entry.retail)} / kg
                    </span>
                    <small
                      className={
                        entry.stock > 0 && entry.stock <= entry.low
                          ? "co-low"
                          : undefined
                      }
                    >
                      {entry.stock > 0
                        ? `${kg(entry.stock)} ${t("left")}${entry.stock <= entry.low ? " · " + t("Low stock") : ""}`
                        : t("Out of stock")}
                    </small>
                  </span>
                  {riceId === entry.id ? (
                    <Check
                      className="co-selected"
                      size={17}
                      aria-hidden="true"
                    />
                  ) : (
                    index < 9 && (
                      <kbd className="co-key" aria-hidden="true">
                        {index + 1}
                      </kbd>
                    )
                  )}
                </button>
              ))}
            </div>
          ) : (
            <p className="co-muted">
              {t("Add a rice variety in Stock to start selling.")}
            </p>
          )}

          <h2 className="co-step-title">
            <Step n={2} done={canAdd || (items.length > 0 && !rice)} />
            {t("How Much?")}
          </h2>
          <div className="co-measure">
            <fieldset className="co-field">
              <legend>{t("Unit")}</legend>
              <div className="co-unit-options">
                {units.map((option) => (
                  <button
                    type="button"
                    className="co-unit"
                    key={option}
                    aria-pressed={unit === option}
                    onClick={() => chooseUnit(option)}
                  >
                    {t(option)}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="co-field">
              <div className="co-label-row">
                <label htmlFor="co-quantity">
                  {pesos ? t("Amount (₱)") : t("Quantity")}
                </label>
                <span className="co-help">
                  {unit === "Gantang"
                    ? t("1 gantang = 2.25 kg")
                    : unit === "Sack" && rice
                      ? tr("1 sack = {weight}", { weight: kg(rice.sack) }) +
                        (rice.sackPrice ? " · " + money(rice.sackPrice) : "")
                      : unit === "Peso"
                        ? t("The weight follows the peso amount.")
                        : ""}
                </span>
              </div>
              <div className="co-stepper">
                <button
                  type="button"
                  aria-label={t("Decrease quantity")}
                  disabled={malformed || partial}
                  onClick={() => adjustQty(pesos ? -10 : -1)}
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
                <input
                  id="co-quantity"
                  ref={quantityInput}
                  className={
                    activeTarget === "quantity" ? "co-target" : undefined
                  }
                  aria-invalid={malformed}
                  inputMode={keypad ? "none" : "decimal"}
                  value={qty}
                  placeholder="0"
                  onFocus={() => targetKeypad("quantity")}
                  onClick={() => targetKeypad("quantity")}
                  onChange={(event) => {
                    setQty(event.target.value);
                  }}
                />
                <button
                  type="button"
                  aria-label={t("Increase quantity")}
                  disabled={malformed}
                  onClick={() => adjustQty(pesos ? 10 : 1)}
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
              <div
                className="co-quantity-shortcuts"
                role="group"
                aria-label={t("Quick quantity")}
              >
                {/* Tap the amount the customer asked for. Tapping twice does
                    not add up, so 2 never becomes 4 by mistake. */}
                {shortcuts[pesos ? "pesos" : "weight"].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    aria-label={tr(
                      pesos ? "Set amount to ₱{n}" : "Set quantity to {n}",
                      { n: amount },
                    )}
                    aria-pressed={Number(qty) === amount}
                    onClick={() => setQty(String(amount))}
                  >
                    {amount === 0.25 ? "¼" : amount === 0.5 ? "½" : amount}
                  </button>
                ))}
              </div>
              <p className={"co-help" + (currentLine ? " co-result" : "")}>
                {currentLine
                  ? kg(currentLine.grams) + " · " + money(currentLine.total)
                  : rice && !qty
                    ? t("Type or tap a quantity")
                    : "\u00a0"}
              </p>
            </div>
          </div>
          {activeTarget === "quantity" && (
            <Keypad
              target="quantity"
              value={qty}
              input={quantityInput}
              onChange={setQty}
              onDone={() => closeKeypad("quantity")}
            />
          )}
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
            <Plus size={18} aria-hidden="true" /> {t("Add Another Rice")}
          </button>
        </section>

        <section
          className="co-card co-summary"
          aria-labelledby="co-summary-label"
        >
          <div className="co-card-top">
            <h2 id="co-summary-label">{t("Your Sale")}</h2>
            {wholesale && (
              <span className="co-badge">{t("Wholesale prices")}</span>
            )}
          </div>
          {lines.length ? (
            <ul className="co-lines" aria-label={t("Rice in this sale")}>
              {lines.map((entry, index) => (
                <li key={index}>
                  <span>
                    <strong>{entry.name}</strong>
                    <small>
                      {unitText(entry.qty, entry.unit)} · {kg(entry.grams)}
                    </small>
                  </span>
                  <strong>{money(entry.total)}</strong>
                  <button
                    type="button"
                    className="co-remove"
                    aria-label={tr("Remove {name} from sale", {
                      name: entry.name,
                    })}
                    onClick={() => removeLine(index)}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="co-empty">
              <ShoppingBag size={19} aria-hidden="true" />{" "}
              {t("Choose rice to see your total.")}
            </p>
          )}
          {discount > 0 && !itemError && (
            <div className="co-change">
              <span>{t("Subtotal")}</span>
              <strong>{money(subtotal)}</strong>
            </div>
          )}
          {discountKind ? (
            <div className="co-field co-discount">
              {senior && (
                <>
                  <label htmlFor="co-senior-id">
                    {t("Senior or PWD ID number")}
                  </label>
                  <input
                    id="co-senior-id"
                    autoFocus
                    maxLength={40}
                    value={seniorId}
                    onChange={(event) => setSeniorId(event.target.value)}
                  />
                </>
              )}
              <label htmlFor="co-discount">
                {senior
                  ? t("Senior/PWD discount (₱)")
                  : t("Discount (₱, optional)")}
              </label>
              <div className="co-cash-input">
                <span aria-hidden="true">₱</span>
                <input
                  id="co-discount"
                  autoFocus={!senior}
                  inputMode="decimal"
                  placeholder="0.00"
                  value={discountEntry}
                  aria-invalid={!!discountError}
                  onChange={(event) =>
                    (senior ? setSeniorText : setDiscountText)(
                      event.target.value,
                    )
                  }
                />
              </div>
              {senior && (
                <p className="co-help">
                  {t(
                    "5% off, up to ₱125 a week. Check the booklet for discounts already used this week.",
                  )}
                </p>
              )}
              {discountError && (
                <p className="co-error" role="alert">
                  {discountError}
                </p>
              )}
              <button type="button" className="co-link" onClick={closeDiscount}>
                {t("Remove discount")}
              </button>
            </div>
          ) : (
            <div className="co-discount-links">
              <button
                type="button"
                className="co-link"
                disabled={!lines.length}
                onClick={() => approve(() => setDiscountKind("plain"))}
              >
                {t("Add discount")}
              </button>
              {!wholesale && (
                <button
                  type="button"
                  className="co-link"
                  disabled={!lines.length}
                  onClick={() => setDiscountKind("senior")}
                >
                  {t("Senior/PWD 5%")}
                </button>
              )}
            </div>
          )}
          <div className="co-total">
            <span>{t("Total")}</span>
            {/* The key restarts the short pulse whenever the total changes. */}
            <strong key={total}>{itemError ? "—" : money(total)}</strong>
          </div>
          <div className="co-payment">
            <h2 className="co-step-title">
              <Step n={3} done={ready} />
              {t("Payment")}
            </h2>
            <div
              className="co-switch co-methods"
              role="group"
              aria-label={t("Payment type")}
            >
              {(["Cash", "GCash", "Maya", "Credit"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={pay === option}
                  onClick={() => {
                    setPay(option);
                    if (option !== "Cash" && keypadTarget === "cash")
                      setKeypadTarget(null);
                    setError("");
                  }}
                >
                  {option === "Cash" ? (
                    <Banknote size={18} aria-hidden="true" />
                  ) : option === "Credit" ? (
                    <UserRound size={18} aria-hidden="true" />
                  ) : (
                    <Smartphone size={18} aria-hidden="true" />
                  )}{" "}
                  {t(option)}
                </button>
              ))}
            </div>
            {wallet ? (
              <div className="co-field">
                <label htmlFor="co-reference">
                  {t(pay)} {t("reference no. (optional)")}
                </label>
                <input
                  id="co-reference"
                  maxLength={40}
                  inputMode="numeric"
                  placeholder="e.g. 1012 345 678901"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                />
                <div className="co-change">
                  <span>
                    <Smartphone size={16} aria-hidden="true" />{" "}
                    {t("Amount to receive")}
                  </span>
                  <strong>{validOrder ? money(total) : "—"}</strong>
                </div>
                <p className="co-help">
                  {t("Check the payment on the shop phone before completing.")}
                </p>
              </div>
            ) : credit ? (
              <div className="co-field">
                {addingCustomer ? (
                  <>
                    <label htmlFor="co-customer-name">
                      {t("Customer name")}
                    </label>
                    <input
                      id="co-customer-name"
                      maxLength={60}
                      value={newName}
                      onChange={(event) => setNewName(event.target.value)}
                      placeholder={t("Enter a name")}
                      aria-invalid={!!duplicate}
                      aria-describedby={
                        duplicate ? "duplicate-name" : undefined
                      }
                    />
                    {duplicate && (
                      <p className="co-error" role="alert" id="duplicate-name">
                        {tr(
                          "{name} already exists. Choose the existing customer or add an initial for someone else.",
                          { name: duplicate },
                        )}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <label htmlFor="co-customer">{t("Customer")}</label>
                    <div className="co-select">
                      <select
                        id="co-customer"
                        value={customerChoice}
                        onChange={(event) =>
                          setCustomerChoice(event.target.value)
                        }
                      >
                        <option value="">{t("Choose a customer")}</option>
                        {customers.map((entry) => (
                          <option key={entry}>{entry}</option>
                        ))}
                      </select>
                      <ChevronDown size={17} aria-hidden="true" />
                    </div>
                  </>
                )}
                {customers.length > 0 && (
                  <button
                    type="button"
                    className="co-link"
                    onClick={() => setAddingCustomer(!addingCustomer)}
                  >
                    {addingCustomer
                      ? t("Choose existing customer")
                      : t("Add new customer")}
                  </button>
                )}
                <label htmlFor="co-down">{t("Down payment (optional)")}</label>
                <div className="co-cash-input">
                  <span aria-hidden="true">₱</span>
                  <input
                    id="co-down"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={downText}
                    aria-invalid={!!downError}
                    onChange={(event) => setDownText(event.target.value)}
                  />
                </div>
                {downError && (
                  <p className="co-error" role="alert">
                    {downError}
                  </p>
                )}
                {!!down && !downError && (
                  <>
                    <div
                      className="co-switch co-down-methods"
                      role="group"
                      aria-label={t("Down payment by")}
                    >
                      {methods.map((option) => (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={downMethod === option}
                          onClick={() => setDownMethod(option)}
                        >
                          {t(option)}
                        </button>
                      ))}
                    </div>
                    {downMethod !== "Cash" && (
                      <>
                        <label htmlFor="co-down-reference">
                          {t(downMethod)} {t("reference no. (optional)")}
                        </label>
                        <input
                          id="co-down-reference"
                          maxLength={40}
                          inputMode="numeric"
                          value={downReference}
                          onChange={(event) =>
                            setDownReference(event.target.value)
                          }
                        />
                      </>
                    )}
                  </>
                )}
                <div className="co-change">
                  <span>{t("Added to credit")}</span>
                  <strong>{validOrder ? money(owedNow) : "—"}</strong>
                </div>
                {customerAccount && (
                  <p className={"co-help" + (overLimit ? " co-low" : "")}>
                    {t("Current balance")} {money(customerAccount.due)}
                    {customerAccount.profile?.limit
                      ? ` · ${t("limit")} ${money(customerAccount.profile.limit)}`
                      : ""}
                    {overLimit
                      ? ` · ${t("This sale goes over the limit.")}`
                      : ""}
                    {customerAccount.overdue ? ` · ${t("Overdue")}` : ""}
                  </p>
                )}
              </div>
            ) : (
              <div className="co-field">
                <label htmlFor="co-cash">{t("Cash received")}</label>
                <div className="co-cash-input">
                  <span aria-hidden="true">₱</span>
                  <input
                    id="co-cash"
                    ref={cashInput}
                    className={
                      activeTarget === "cash" ? "co-target" : undefined
                    }
                    inputMode={keypad ? "none" : "decimal"}
                    placeholder="0.00"
                    value={cash}
                    onFocus={() => targetKeypad("cash")}
                    onClick={() => targetKeypad("cash")}
                    onChange={(event) => setCash(event.target.value)}
                  />
                </div>
                <div className="co-quick">
                  <button
                    type="button"
                    disabled={!validOrder}
                    onClick={() =>
                      setTender({
                        cash: (total / 100).toFixed(2),
                        exactTotal: total,
                      })
                    }
                  >
                    {t("Exact amount")}
                  </button>
                  {[100, 200, 500, 1000].map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      disabled={!validOrder || total > amount * 100}
                      onClick={() => setCash(String(amount))}
                    >
                      ₱{amount.toLocaleString("en-US")}
                    </button>
                  ))}
                </div>
                {cash && cashAmount === null && (
                  <p className="co-error" role="alert">
                    {t("Enter a valid peso amount, such as 500 or 500.50.")}
                  </p>
                )}
                <div
                  className={
                    "co-change co-change-due" +
                    (!validOrder || cashAmount === null
                      ? ""
                      : change === null
                        ? " co-short"
                        : " co-enough")
                  }
                  aria-live="polite"
                >
                  <span>
                    <Coins size={16} aria-hidden="true" />{" "}
                    {confirmCash && validOrder
                      ? t("Confirm cash again")
                      : validOrder && cashAmount !== null && change === null
                        ? t("More needed")
                        : t("Change")}
                  </span>
                  <strong>
                    {!validOrder || cashAmount === null
                      ? "—"
                      : money(Math.abs(cashAmount - total))}
                  </strong>
                </div>
                {activeTarget === "cash" && (
                  <Keypad
                    target="cash"
                    value={cash}
                    input={cashInput}
                    onChange={setCash}
                    onDone={() => closeKeypad("cash")}
                  />
                )}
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
            {saving ? t("Saving…") : t("Complete Sale")}
          </button>
          {blocker && !saving && (
            <p className="co-help co-blocker">{blocker}</p>
          )}
        </section>
      </div>
      <div className="co-mobile-pay">
        <div>
          <small>
            {t("Total")}
            {wholesale && <span className="co-badge">{t("Wholesale")}</span>}
          </small>
          <b>{itemError ? "—" : money(total)}</b>
        </div>
        <button
          type="button"
          className="btn primary"
          disabled={!validOrder || saving}
          onClick={() => {
            if (ready) void complete();
            else if (keypad && pay === "Cash") {
              setKeypadTarget("cash");
              lastTarget.current = "cash";
              cashInput.current?.focus({ preventScroll: true });
            } else
              document
                .querySelector(".co-summary")
                ?.scrollIntoView({ block: "end" });
          }}
        >
          {saving ? t("Saving…") : ready ? t("Complete Sale") : t("Payment")}
        </button>
      </div>
      <dialog className="co-dialog" ref={dialog} aria-labelledby="co-discard">
        <h2 id="co-discard">{t("Discard this order?")}</h2>
        <p>{t("The rice and payment you entered will be cleared.")}</p>
        <div>
          <button
            type="button"
            className="co-add"
            onClick={() => dialog.current?.close()}
          >
            {t("Keep selling")}
          </button>
          <button type="button" className="co-discard" onClick={back}>
            {t("Discard")}
          </button>
        </div>
      </dialog>
    </section>
  );
}
