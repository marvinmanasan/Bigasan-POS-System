import {
  useEffect,
  useId,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ShoppingBasket,
  Warehouse,
  UsersRound,
  ReceiptText,
  Settings,
  CloudCheck,
  CloudOff,
  Banknote,
  Wallet,
  Wheat,
  ChevronRight,
  X,
  Plus,
  CheckCircle2,
  ArrowRight,
  CircleAlert,
  CalendarDays,
  BarChart3,
  Download,
  Lock,
  UserPlus,
  CircleHelp,
} from "lucide-react";
import "@fontsource-variable/dm-sans/index.css";
import "./style.css";
import { summarize, pageSize } from "./summary";
import {
  account,
  profit,
  type Action,
  type Rice,
  type Shop,
  type State,
} from "./ledger";
import {
  subscribe,
  protect,
  getSnapshot,
  init,
  dispatch,
  resetDemo,
  startShop,
  loadFile,
  sync,
} from "./store";
import { money, kg, day, stamp, untilMidnight } from "./format";
import Stock from "./Stock";
import Checkout from "./Checkout";
import Forms, { type Form } from "./Forms";
import Receipt, { paidBy, receiptNumber } from "./Receipt";
import Reports, { shortDay } from "./Reports";
import SettingsPage from "./Settings";
import Chart from "./Chart";
import { download } from "./csv";
import { lastDays, dailySales, salesCsv } from "./reportData";
import { hashPin } from "./pin";
import { startPage } from "./start";
import Meter from "./Meter";
import ShopSetup from "./ShopSetup";
import { explain, locale, t, tr } from "./i18n";

const pages = [
  "Home",
  "Sell Rice",
  "Stock",
  "Credit",
  "Sales History",
  "Reports",
  "Settings",
] as const;
type Page = (typeof pages)[number];
const icons = [
  LayoutDashboard,
  ShoppingBasket,
  Warehouse,
  UsersRound,
  ReceiptText,
  BarChart3,
  Settings,
];
type Modal =
  | Form
  | { kind: "receipt" | "void"; id: string }
  | { kind: "reset" }
  | { kind: "leave"; page: Page }
  | { kind: "pin"; then: () => void }
  | { kind: "setup" }
  | { kind: "cancelEntry"; action: Action; text: string }
  | { kind: "help" };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const unlockFor = 5 * 60_000;
const filters = [
  "All",
  "Cash",
  "GCash",
  "Maya",
  "Credit",
  "Cancelled",
] as const;

function PinCheck({ hash, done }: { hash: string; done: () => void }) {
  const [pin, setPin] = useState("");
  const [problem, setProblem] = useState("");
  return (
    <form
      className="rp-form"
      onSubmit={(event) => {
        event.preventDefault();
        void hashPin(pin)
          .then((value) => {
            if (value === hash) return done();
            setProblem(t("Wrong PIN. Try again."));
            setPin("");
          })
          .catch((error: unknown) =>
            setProblem(explain(error, "Could not check the PIN.")),
          );
      }}
    >
      <h2>
        <Lock size={20} /> {t("Owner PIN")}
      </h2>
      <p className="rp-form-subtitle">
        {t("Enter the owner PIN to continue.")}
      </p>
      <input
        autoFocus
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        aria-label={t("Owner PIN")}
        maxLength={6}
        value={pin}
        onChange={(e) => {
          setProblem("");
          setPin(e.target.value.replace(/\D/g, ""));
        }}
      />
      {problem && (
        <p className="rp-form-error" role="alert">
          {problem}
        </p>
      )}
      <button className="btn primary" disabled={pin.length < 4}>
        {t("Unlock")}
      </button>
    </form>
  );
}

const guide = [
  [
    "Sell rice",
    "Tap a rice, pick kilo, gantang, sack or a peso amount, then tap how much. Add another rice if the customer buys more than one kind.",
  ],
  [
    "Get paid",
    "Choose Cash, GCash, Maya or Credit. For cash, type what the customer gave or tap a quick amount. The change shows right away.",
  ],
  [
    "Fix a mistake",
    "Right after a sale, tap Undo Sale within 60 seconds. Later, the owner cancels the sale from Sales History with the PIN.",
  ],
  [
    "End of day",
    "In Reports, choose Close Today and count the cash drawer. The app shows if it is short or over.",
  ],
  [
    "Keyboard",
    "Number keys 1 to 9 pick a rice. Then type the quantity. Enter completes a ready sale.",
  ],
] as const;

function Help({ close }: { close: () => void }) {
  return (
    <div className="help-guide">
      <h2>
        <CircleHelp size={22} /> {t("Quick guide")}
      </h2>
      <ol>
        {guide.map(([title, text]) => (
          <li key={title} className={title === "Keyboard" ? "keys" : undefined}>
            <strong>{t(title)}</strong>
            <p>{t(text)}</p>
          </li>
        ))}
      </ol>
      <button className="btn primary wide" onClick={close}>
        {t("Got it")}
      </button>
    </div>
  );
}

function Dialog({
  children,
  close,
  wide,
}: {
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const el = useRef<HTMLDialogElement>(null);
  const fallback = useId();
  useEffect(() => {
    const modal = el.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  // Name the dialog after its own heading, so screen readers announce
  // "Owner PIN" or "Add Stock" instead of one generic name for all.
  useEffect(() => {
    const modal = el.current!;
    const heading = modal.querySelector("h2");
    if (!heading) {
      modal.removeAttribute("aria-labelledby");
      return;
    }
    if (!heading.id) heading.id = fallback;
    modal.setAttribute("aria-labelledby", heading.id);
  });
  return (
    <dialog
      className={wide ? "sheet wide-sheet" : "sheet"}
      ref={el}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <button className="close" aria-label={t("Close")} onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  );
}

function App() {
  const { state, status, error } = useSyncExternalStore(subscribe, getSnapshot);
  const [page, setPage] = useState<Page>(startPage);
  const [modal, show] = useState<Modal | null>(null);
  const [notice, notify] = useState("");
  const [issue, fail] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [customerQuery, searchCustomers] = useState("");
  // Sales History filters stay put while staff visit other screens.
  const [query, search] = useState("");
  const [todayOnly, filter] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [paidFilter, setPaidFilter] = useState<(typeof filters)[number]>("All");
  const [unlocked, setUnlocked] = useState(0);
  const [fresh, setFresh] = useState("");
  // A new number gives the next customer an empty checkout.
  const [round, nextRound] = useState(0);
  const [, relabel] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    void init().catch(() => {});
    let timer: number;
    function updateDay() {
      const n = Date.now();
      tick(n);
      window.clearTimeout(timer);
      timer = window.setTimeout(updateDay, untilMidnight(n));
    }
    updateDay();
    document.addEventListener("visibilitychange", updateDay);
    window.addEventListener("focus", updateDay);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", updateDay);
      window.removeEventListener("focus", updateDay);
    };
  }, []);
  useLayoutEffect(() => {
    protect(dirty || busy || !!modal);
  }, [dirty, busy, modal]);
  // The owner view locks again by itself, on whatever screen is open.
  useEffect(() => {
    if (!unlocked) return;
    const id = setTimeout(
      () => setUnlocked(0),
      Math.max(0, unlocked - Date.now()),
    );
    return () => clearTimeout(id);
  }, [unlocked]);
  const today = day(now);
  const summary = useMemo(
    () => (state ? summarize(state, today) : null),
    [state, today],
  );
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => notify(""), 3500);
      return () => clearTimeout(id);
    }
  }, [notice]);
  if (!state || !summary)
    return <div className="loading">{t(error || status)}</div>;
  function go(next: Page) {
    setPage(next);
    setDirty(false);
    show(null);
    fail("");
    searchCustomers("");
    setHistoryPage(0);
    window.scrollTo(0, 0);
    tick(Date.now());
  }
  function nav(next: Page) {
    if (next === page) return;
    if (dirty) show({ kind: "leave", page: next });
    else go(next);
  }
  const close = () => {
    if (!busy) {
      show(null);
      fail("");
    }
  };
  async function submit(action?: Action) {
    setBusy(true);
    fail("");
    try {
      if (action) await dispatch(action);
      else await resetDemo();
      tick(Date.now());
      if (action?.type === "sale") {
        // Stay on Sell Rice so the next customer is one tap away.
        go("Sell Rice");
        nextRound((n) => n + 1);
        const id = getSnapshot().state!.sales[0].id;
        setFresh(id);
        show({ kind: "receipt", id });
      } else {
        show(null);
        if (!action) go("Home");
      }
      // The receipt itself confirms a sale, so no toast covers it.
      if (action?.type !== "sale")
        notify(
          t(
            action
              ? {
                  sale: "Sale saved",
                  pay: "Payment recorded",
                  edit: "Rice details saved",
                  deliver: "Stock added",
                  addRice: "Rice variety added",
                  removeStock: "Stock removed",
                  archive: "Variety archived",
                  restoreRice: "Variety restored",
                  void:
                    fresh && action.type === "void" && action.id === fresh
                      ? "Sale undone · Stock restored"
                      : "Sale cancelled · Stock restored",
                  expense: "Expense recorded",
                  close: "Day closed",
                  profile: "Customer saved",
                  shop: "Store details saved",
                  voidPayment: "Payment cancelled",
                  voidExpense: "Expense cancelled",
                  voidClosing: "Closing cancelled",
                  removeCustomer: "Customer removed",
                }[action.type]
              : "Demo data restored",
          ),
        );
      if (action?.type === "void") setFresh("");
    } catch (e) {
      if (action?.type === "sale" || action?.type === "shop") throw e;
      fail(explain(e, "Could not save. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  /** Replaces every record, then opens Home on the new ones. */
  async function replaceRecords(work: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await work();
      go("Home");
      notify(t(done));
    } finally {
      setBusy(false);
    }
  }
  const { sales, cash, wallet, customers } = summary;
  const shop = state.shop;
  const pinOn = !!shop?.pin;
  // Without a PIN, everyone sees cost and profit.
  const owner = !pinOn || unlocked > 0;
  function guard(then: () => void) {
    if (!shop?.pin || Date.now() < unlocked) then();
    else show({ kind: "pin", then });
  }
  const guarded = (next: Modal) => guard(() => show(next));
  function open(form: Form) {
    if (
      form.kind === "edit" ||
      form.kind === "addRice" ||
      form.kind === "removeStock" ||
      form.kind === "archive" ||
      form.kind === "restoreRice" ||
      (form.kind === "profile" && form.id)
    )
      guarded(form);
    else show(form);
  }
  const cancelEntry = (action: Action, text: string) =>
    guarded({ kind: "cancelEntry", action, text });
  function clearFilters() {
    search("");
    setFrom("");
    setTo("");
    setPaidFilter("All");
    setHistoryPage(0);
  }
  const query$ = query.trim().toLowerCase();
  const base = todayOnly ? summary.receipts : state.sales;
  const history = base.filter((s) => {
    const d = day(s.at);
    if (from && d < from) return false;
    if (to && d > to) return false;
    if (paidFilter === "Cancelled") {
      if (!s.voided) return false;
    } else if (paidFilter !== "All" && (s.voided || paidBy(s) !== paidFilter))
      return false;
    if (!query$) return true;
    return [
      receiptNumber(s),
      s.id,
      s.customer ?? "",
      s.reference ?? "",
      ...s.lines.map((l) => l.name),
    ].some((text) => text.toLowerCase().includes(query$));
  });
  const historyTotal = sum(
    history.filter((s) => !s.voided).map((s) => s.total),
  );
  const filtered = !!(query$ || from || to || paidFilter !== "All");
  const pagesCount = Math.max(1, Math.ceil(history.length / pageSize));
  const index = Math.min(historyPage, pagesCount - 1);
  function moveHistory(next: number) {
    setHistoryPage(next);
    window.scrollTo(0, 0);
  }
  const unpaid = customers.filter((c) => c.due > 0);
  const overdue = unpaid.filter((c) => account(state, c.name, now).overdue);
  const activeRice = state.rice.filter((r) => !r.archived);
  const low = activeRice.filter((r) => r.stock <= r.low);
  const todayProfit = sales.map(profit);
  const profitKnown = todayProfit.every((p) => p !== null);
  const stats = [
    {
      label: "Sales Today",
      value: money(sum(sales.map((s) => s.total))),
      icon: ReceiptText,
      detail:
        sales.length +
        " " +
        t("sales") +
        (owner && profitKnown && sales.length
          ? ` · ${money(sum(todayProfit as number[]))} ${t("profit")}`
          : ""),
      to: "Sales History",
    },
    {
      label: "Cash Received",
      value: money(cash),
      icon: Banknote,
      detail: wallet ? `+ ${money(wallet)} GCash/Maya` : t("Collected today"),
      to: "Reports",
    },
    {
      label: "Rice Remaining",
      value: kg(sum(state.rice.map((r) => r.stock))),
      icon: Wheat,
      detail:
        activeRice.length +
        " " +
        (activeRice.length === 1 ? t("variety") : t("varieties")) +
        (low.length ? ` · ${low.length} ${t("low")}` : ""),
      to: "Stock",
    },
    {
      label: "Unpaid Credit",
      value: money(sum(unpaid.map((c) => c.due))),
      icon: Wallet,
      detail:
        unpaid.length +
        " " +
        t("customers") +
        (overdue.length ? ` · ${overdue.length} ${t("overdue")}` : ""),
      to: "Credit",
    },
  ] as const;
  const week = dailySales(state, lastDays(now, 7)).map((d) => ({
    key: d.day,
    label: d.day === today ? t("Today") : shortDay(d.day),
    value: d.total,
  }));
  const date = new Date(now).toLocaleDateString(locale(), {
    timeZone: "Asia/Manila",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const online = status.startsWith("Online");
  // Cloud saving is off on purpose, so nothing is wrong: show it calmly.
  const local = status.includes("not set up");
  const short =
    online || local
      ? "Saved"
      : status.startsWith("Saving")
        ? "Saving…"
        : status.startsWith("Offline")
          ? "Offline"
          : "Saved here";
  const sale =
    modal && "id" in modal
      ? state.sales.find((s) => s.id === modal.id)
      : undefined;
  const toast = notice && (
    <div role="status" className="toast">
      <CheckCircle2 size={20} />
      {notice}
    </div>
  );
  const label = (p: Page) =>
    p === "Sales History" ? (
      <>
        <span className="desktop">{t("Sales History")}</span>
        <span className="short">{t("History")}</span>
      </>
    ) : (
      t(p)
    );
  function receipts(list: State["sales"], empty?: string) {
    return list.length ? (
      list.map((s) => (
        <button
          key={s.id}
          className="row"
          onClick={() => show({ kind: "receipt", id: s.id })}
        >
          <span className="grow">
            <strong>
              {s.lines[0].name}
              {s.lines.length > 1 ? " +" + (s.lines.length - 1) : ""}
            </strong>
            <small>
              {day(s.at) === today
                ? stamp(s.at).split(", ").pop()
                : stamp(s.at)}
              {" · "}
              {kg(sum(s.lines.map((l) => l.grams)))}
              {s.customer ? " · " + s.customer : ""}
            </small>
          </span>
          <span
            className={
              "badge " +
              (s.voided
                ? "red"
                : s.customer
                  ? "gold"
                  : s.method && s.method !== "Cash"
                    ? "blue"
                    : "")
            }
          >
            {s.voided ? t("Cancelled") : t(paidBy(s))}
          </span>
          <b className="price">{money(s.total)}</b>
          <ChevronRight size={18} />
        </button>
      ))
    ) : (
      <p className="empty">
        {empty ??
          (filtered
            ? t("No sales match these filters.")
            : t("No sales yet. Choose Sell Rice to start."))}
      </p>
    );
  }
  return (
    <>
      <aside className="no-print">
        <div className="brand">
          <img src="/mark.svg" alt="" />
          Bigasan <span>POS</span>
        </div>
        <nav>
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <button
                key={p}
                className={page === p ? "active" : ""}
                aria-current={page === p ? "page" : undefined}
                onClick={() => nav(p)}
              >
                <Icon />
                <span>{label(p)}</span>
              </button>
            );
          })}
        </nav>
        <div className="demo">
          <b>{shop?.name ?? "Demo Store"}</b>
          <small>
            {pinOn ? t("Owner PIN on") + " · " : ""}
            {t("Fictional records only")}
          </small>
        </div>
      </aside>
      <main className="no-print">
        <div className="wrap">
          <header className="top">
            <div className="date">
              <CalendarDays size={19} />
              {date}
            </div>
            <div className="mobile brand">
              <img src="/mark.svg" alt="" />
              Bigasan
            </div>
            <div className="top-actions">
              {pinOn && owner && (
                <button
                  className="secondary help"
                  aria-label={t("Lock owner view")}
                  onClick={() => setUnlocked(0)}
                >
                  <Lock />
                  <span className="desktop">{t("Lock")}</span>
                </button>
              )}
              <button
                className="secondary help"
                aria-label={t("Help")}
                onClick={() => show({ kind: "help" })}
              >
                <CircleHelp />
                <span className="desktop">{t("Help")}</span>
              </button>
              <button
                className={
                  "status " + (online ? "" : local ? "local" : "waiting")
                }
                onClick={() => void sync()}
                aria-live="polite"
                title={t(status)}
              >
                {online ? (
                  <CloudCheck size={19} />
                ) : local ? (
                  <CheckCircle2 size={19} />
                ) : (
                  <CloudOff size={19} />
                )}
                <span className="status-long">
                  {local ? t("Saved on this device") : t(status)}
                </span>
                <span className="status-short">{t(short)}</span>
              </button>
              <button
                className="mobile gear"
                aria-label={t("Settings")}
                onClick={() => nav("Settings")}
              >
                <Settings />
              </button>
            </div>
          </header>
          {page === "Home" && (
            <>
              <div className="hero">
                <div>
                  {shop?.name && <p className="hero-shop">{shop.name}</p>}
                  <h1>{t("Store Overview")}</h1>
                </div>
                <button
                  className="btn primary sell"
                  onClick={() => go("Sell Rice")}
                >
                  <ShoppingBasket />
                  {t("Sell Rice")}
                </button>
              </div>
              {(low.length > 0 || overdue.length > 0) && (
                <div className="alerts">
                  {low.length > 0 && (
                    <button className="alert" onClick={() => go("Stock")}>
                      <CircleAlert size={19} aria-hidden="true" />
                      {tr(
                        low.length === 1
                          ? "{n} rice is low on stock"
                          : "{n} rice varieties are low on stock",
                        { n: low.length },
                      )}
                      <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  )}
                  {overdue.length > 0 && (
                    <button className="alert red" onClick={() => go("Credit")}>
                      <CircleAlert size={19} aria-hidden="true" />
                      {tr(
                        overdue.length === 1
                          ? "{n} customer is past due"
                          : "{n} customers are past due",
                        { n: overdue.length },
                      )}
                      <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
              <div className="stats panel">
                {stats.map(({ label, value, icon: Icon, detail, ...rest }) => (
                  <button
                    className="metric"
                    onClick={() => {
                      go(rest.to);
                      if (rest.to === "Sales History") {
                        clearFilters();
                        filter(true);
                      }
                    }}
                    key={label}
                  >
                    <div>
                      <Icon size={20} />
                      {t(label)}
                    </div>
                    <b>{value}</b>
                    <small>{detail}</small>
                  </button>
                ))}
              </div>
              <section className="panel pad mt">
                <div className="section-title flush">
                  <h2>{t("Last 7 Days")}</h2>
                  <button onClick={() => go("Reports")}>
                    {t("Reports")} <ArrowRight />
                  </button>
                </div>
                <Chart bars={week} format={money} title={t("Last 7 Days")} />
              </section>
              <div className="columns">
                <section className="panel">
                  <div className="section-title">
                    <h2>{t("Recent Sales")}</h2>
                    <button
                      onClick={() => {
                        go("Sales History");
                        clearFilters();
                        filter(false);
                      }}
                    >
                      {t("View All")} <ArrowRight />
                    </button>
                  </div>
                  {receipts(state.sales.slice(0, 5))}
                </section>
                <section className="panel">
                  <div className="section-title">
                    <h2>{t("Rice Stock")}</h2>
                    <button onClick={() => go("Stock")}>
                      {t("Manage")} <ArrowRight />
                    </button>
                  </div>
                  {!activeRice.length && (
                    <p className="empty">
                      {t("Add a rice variety in Stock to start selling.")}
                    </p>
                  )}
                  {[...low, ...activeRice.filter((r) => r.stock > r.low)].map(
                    (r) => {
                      // Suggest enough sacks to reach twice the warning level.
                      const sacks = Math.max(
                        1,
                        Math.ceil((r.low * 2 - r.stock) / r.sack),
                      );
                      return (
                        <button
                          className="row"
                          aria-label={tr(
                            "Add stock to {name}, {weight} remaining",
                            { name: r.name, weight: kg(r.stock) },
                          )}
                          key={r.id}
                          onClick={() => show({ kind: "delivery", id: r.id })}
                        >
                          <span className="grow">
                            <strong>{r.name}</strong>
                            {r.stock <= r.low && (
                              <small className="warn">
                                {t("Low stock")} · {t("reorder")} {sacks}{" "}
                                {sacks === 1 ? t("sack") : t("sacks")}
                              </small>
                            )}
                            <Meter
                              value={r.stock / Math.max(1, r.low * 5)}
                              tone={r.stock <= r.low ? "low" : ""}
                            />
                          </span>
                          <b>{kg(r.stock)}</b>
                          <Plus size={18} />
                        </button>
                      );
                    },
                  )}
                </section>
              </div>
            </>
          )}
          {page === "Sell Rice" &&
            (!activeRice.length ? (
              <section className="panel settings">
                <h2>{t("No active rice varieties")}</h2>
                <p>{t("Add or restore a variety in Stock.")}</p>
                <button className="btn primary" onClick={() => go("Stock")}>
                  {t("Manage Stock")}
                </button>
              </section>
            ) : (
              <Checkout
                key={round}
                state={{ ...state, rice: activeRice }}
                back={() => go("Home")}
                save={submit}
                onDirty={setDirty}
                approve={guard}
              />
            ))}
          {page === "Stock" && (
            <Stock
              state={state}
              open={open}
              owner={owner}
              unlock={() => guard(() => tick(Date.now()))}
            />
          )}
          {page === "Credit" && (
            <>
              <div className="stock-head">
                <div>
                  <h1>{t("Customer Credit")}</h1>
                  <p className="sub">
                    {money(sum(unpaid.map((c) => c.due)))} {t("outstanding")}
                    {overdue.length
                      ? ` · ${overdue.length} ${t("overdue")}`
                      : ""}
                  </p>
                </div>
                <button
                  className="btn primary"
                  onClick={() => open({ kind: "profile", id: "" })}
                >
                  <UserPlus size={19} />
                  {t("Add Customer")}
                </button>
              </div>
              <input
                type="search"
                placeholder={t("Search customers")}
                aria-label={t("Search customers")}
                value={customerQuery}
                onChange={(e) => searchCustomers(e.target.value)}
              />
              <section className="panel mt">
                {customers
                  .filter((c) =>
                    c.name.toLowerCase().includes(customerQuery.toLowerCase()),
                  )
                  .map((c) => {
                    const info = account(state, c.name, now);
                    const last = Math.max(
                      0,
                      ...state.sales
                        .filter((s) => s.customer === c.name && !s.voided)
                        .map((s) => s.at),
                      ...state.payments
                        .filter((p) => p.customer === c.name)
                        .map((p) => p.at),
                    );
                    return (
                      <button
                        className="row"
                        key={c.name}
                        onClick={() => show({ kind: "customer", id: c.name })}
                      >
                        <span className="grow">
                          <strong>{c.name}</strong>
                          <small>
                            {c.due ? t("Has balance") : t("Fully paid")}
                            {last
                              ? " · " +
                                tr("Last activity {date}", {
                                  date: shortDay(day(last)),
                                })
                              : ""}
                            {info.profile?.phone
                              ? " · " + info.profile.phone
                              : ""}
                            {info.profile?.limit
                              ? ` · ${t("limit")} ${money(info.profile.limit)}`
                              : ""}
                          </small>
                          {!!info.profile?.limit && c.due > 0 && (
                            <Meter
                              value={c.due / info.profile.limit}
                              tone={
                                c.due > info.profile.limit
                                  ? "over"
                                  : c.due > info.profile.limit * 0.8
                                    ? "low"
                                    : ""
                              }
                            />
                          )}
                        </span>
                        {info.overdue && (
                          <span className="badge red">
                            {t("Overdue")} {info.days}d
                          </span>
                        )}
                        <b>{money(c.due)}</b>
                        <ChevronRight />
                      </button>
                    );
                  })}
                {!customers.some((c) =>
                  c.name.toLowerCase().includes(customerQuery.toLowerCase()),
                ) && <p className="empty">{t("No matching customers.")}</p>}
              </section>
            </>
          )}
          {page === "Sales History" && (
            <>
              <div className="stock-head">
                <h1>{t("Sales History")}</h1>
                <button
                  className="btn secondary"
                  onClick={() =>
                    download(
                      `sales-${today.replace(/-/g, "")}.csv`,
                      salesCsv(history, owner),
                    )
                  }
                >
                  <Download size={18} />
                  {t("Export")}
                </button>
              </div>
              <div
                className="stock-tabs mt"
                role="group"
                aria-label={t("Sales History")}
              >
                {["Today", "All Sales"].map((label, i) => (
                  <button
                    aria-pressed={todayOnly === !i}
                    key={label}
                    onClick={() => {
                      filter(!i);
                      // Older dates and "Today" cannot both apply.
                      if (!i) {
                        setFrom("");
                        setTo("");
                      }
                      setHistoryPage(0);
                    }}
                  >
                    {t(label)}
                  </button>
                ))}
              </div>
              <div className="history-filters">
                <input
                  type="search"
                  aria-label={t("Search sales")}
                  placeholder={t("Search customer, rice or receipt no.")}
                  value={query}
                  onChange={(e) => {
                    search(e.target.value);
                    setHistoryPage(0);
                  }}
                />
                <label>
                  {t("From")}
                  <input
                    type="date"
                    value={from}
                    max={to || today}
                    onChange={(e) => {
                      setFrom(e.target.value);
                      if (e.target.value) filter(false);
                      setHistoryPage(0);
                    }}
                  />
                </label>
                <label>
                  {t("To")}
                  <input
                    type="date"
                    value={to}
                    min={from}
                    max={today}
                    onChange={(e) => {
                      setTo(e.target.value);
                      if (e.target.value) filter(false);
                      setHistoryPage(0);
                    }}
                  />
                </label>
                <label>
                  {t("Payment")}
                  <select
                    value={paidFilter}
                    onChange={(e) => {
                      setPaidFilter(e.target.value as typeof paidFilter);
                      setHistoryPage(0);
                    }}
                  >
                    {filters.map((f) => (
                      <option key={f} value={f}>
                        {t(f)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="sub">
                {history.length} {t("receipts")} · {money(historyTotal)}{" "}
                {t("in sales")}
                {filtered && (
                  <>
                    {" · "}
                    <button className="link" onClick={clearFilters}>
                      {t("Clear filters")}
                    </button>
                  </>
                )}
              </p>
              <section className="panel">
                {receipts(
                  history.slice(index * pageSize, (index + 1) * pageSize),
                  todayOnly && !filtered && state.sales.length
                    ? t(
                        "No sales today yet. Choose All Sales to see older receipts.",
                      )
                    : undefined,
                )}
              </section>
              {pagesCount > 1 && (
                <div className="choices">
                  <button
                    className="btn secondary"
                    disabled={index === 0}
                    onClick={() => moveHistory(index - 1)}
                  >
                    {t("Previous")}
                  </button>
                  <span>
                    {tr("{page} of {pages}", {
                      page: index + 1,
                      pages: pagesCount,
                    })}
                  </span>
                  <button
                    className="btn secondary"
                    disabled={index + 1 >= pagesCount}
                    onClick={() => moveHistory(index + 1)}
                  >
                    {t("Next")}
                  </button>
                </div>
              )}
            </>
          )}
          {page === "Reports" && (
            <Reports
              state={state}
              now={now}
              open={show}
              owner={owner}
              guard={guard}
              cancelEntry={cancelEntry}
            />
          )}
          {page === "Settings" && (
            <SettingsPage
              state={state}
              status={status}
              submit={submit}
              guard={guard}
              stock={() => go("Stock")}
              reset={() => guarded({ kind: "reset" })}
              setup={() => guarded({ kind: "setup" })}
              load={(backup) =>
                replaceRecords(() => loadFile(backup), "Backup file loaded")
              }
              recovered={() => {
                go("Home");
                notify(
                  t("Records recovered. Save a new recovery code in Settings."),
                );
              }}
              relabel={() => relabel((n) => n + 1)}
            />
          )}
        </div>
      </main>
      {!modal && toast}
      {modal && (
        <Dialog key={modal.kind} close={close} wide={modal.kind === "setup"}>
          {modal.kind === "pin" && shop?.pin ? (
            <PinCheck
              hash={shop.pin}
              done={() => {
                setUnlocked(Date.now() + unlockFor);
                const then = modal.then;
                show(null);
                then();
              }}
            />
          ) : modal.kind === "help" ? (
            <Help close={close} />
          ) : modal.kind === "setup" ? (
            <ShopSetup
              state={state}
              start={(details: Omit<Shop, "pin">, rice: Omit<Rice, "id">[]) =>
                replaceRecords(
                  () => startShop(details, rice),
                  "Your shop is ready",
                )
              }
            />
          ) : modal.kind === "receipt" && sale ? (
            <Receipt
              sale={sale}
              shop={shop}
              go={() => go("Sell Rice")}
              cancel={() => guarded({ kind: "void", id: sale.id })}
              undo={
                sale.id === fresh
                  ? () => void submit({ type: "void", id: sale.id })
                  : undefined
              }
              notify={notify}
            />
          ) : modal.kind === "customer" ||
            modal.kind === "edit" ||
            modal.kind === "delivery" ||
            modal.kind === "archive" ||
            modal.kind === "restoreRice" ||
            modal.kind === "addRice" ||
            modal.kind === "removeStock" ||
            modal.kind === "expense" ||
            modal.kind === "close" ||
            modal.kind === "profile" ? (
            <Forms
              state={state}
              form={modal}
              submit={submit}
              open={open}
              owner={owner}
              cancelEntry={cancelEntry}
            />
          ) : modal.kind === "cancelEntry" ? (
            <>
              <h2>{t("Cancel this entry?")}</h2>
              <p className="sub">
                <strong>{modal.text}</strong>
              </p>
              <p className="sub">
                {t(
                  "Use this for a typing mistake. The entry stays in the list as Cancelled and stops counting.",
                )}
              </p>
              <div className="choices">
                <button className="btn secondary" onClick={close}>
                  {t("Go Back")}
                </button>
                <button
                  className="btn danger"
                  disabled={busy}
                  onClick={() => void submit(modal.action)}
                >
                  {t("Yes, Cancel Entry")}
                </button>
              </div>
            </>
          ) : modal.kind === "leave" ||
            modal.kind === "reset" ||
            modal.kind === "void" ? (
            <>
              <h2>
                {modal.kind === "leave"
                  ? t("Discard this order?")
                  : modal.kind === "reset"
                    ? t("Restore demo data?")
                    : t("Cancel this sale?")}
              </h2>
              <p className="sub">
                {modal.kind === "leave"
                  ? t("The rice and payment you entered will be cleared.")
                  : modal.kind === "reset"
                    ? t(
                        "This replaces all sales, payments, prices and stock on this device and its online copy with the original sample records. This cannot be undone.",
                      )
                    : t(
                        "This restores the rice and reverses the sale amount. The receipt stays in history.",
                      )}
              </p>
              <div className="choices">
                <button className="btn secondary" onClick={close}>
                  {modal.kind === "leave" ? t("Keep selling") : t("Go Back")}
                </button>
                <button
                  className="btn danger"
                  disabled={busy}
                  onClick={() =>
                    modal.kind === "leave"
                      ? go(modal.page)
                      : modal.kind === "reset"
                        ? void submit()
                        : sale && void submit({ type: "void", id: sale.id })
                  }
                >
                  {modal.kind === "leave"
                    ? t("Discard")
                    : modal.kind === "reset"
                      ? t("Restore Data")
                      : t("Yes, Cancel Sale")}
                </button>
              </div>
            </>
          ) : null}
          {issue && (
            <p role="alert" className="problem">
              <CircleAlert />
              {issue}
            </p>
          )}
          {toast}
        </Dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
