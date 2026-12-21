import {
  useEffect,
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
  Pencil,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  CircleAlert,
  CalendarDays,
} from "lucide-react";
import "@fontsource-variable/dm-sans/index.css";
import "./style.css";
import Recovery from "./Recovery";
import { summarize, pageSize } from "./summary";
import { type State, type Sale, type Action } from "./ledger";
import {
  subscribe,
  protect,
  getSnapshot,
  init,
  dispatch,
  resetDemo,
  sync,
} from "./store";
import { money, kg, day, stamp, untilMidnight } from "./format";
import Checkout from "./Checkout";
import Forms, { type Form } from "./Forms";

const pages = [
  "Home",
  "Sell Rice",
  "Stock",
  "Credit",
  "Sales History",
  "Settings",
] as const;
type Page = (typeof pages)[number];
const icons = [
  LayoutDashboard,
  ShoppingBasket,
  Warehouse,
  UsersRound,
  ReceiptText,
  Settings,
];
type Modal =
  | Form
  | { kind: "receipt" | "void"; id: string }
  | { kind: "reset" }
  | { kind: "leave"; page: Page };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const short = (s: Sale) =>
  s.id.startsWith("demo-")
    ? s.id.replace("demo-", "").toUpperCase()
    : s.id.slice(0, 8).toUpperCase();

function Dialog({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = el.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog
      className="sheet"
      aria-label="Transaction details"
      ref={el}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <button className="close" aria-label="Close" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  );
}

function Receipt({
  sale: s,
  go,
  cancel,
}: {
  sale: Sale;
  go: () => void;
  cancel: () => void;
}) {
  return (
    <>
      <h2>{s.voided ? "Cancelled Sale" : "Sale Receipt"}</h2>
      <p className="sub">
        #{short(s)} · {stamp(s.at)}
      </p>
      <p className="badge">
        {s.wholesale ? "Wholesale" : "Retail"} ·{" "}
        {s.customer ? "Credit · " + s.customer : "Cash"}
      </p>
      {s.lines.map((l, i) => (
        <div key={i} className="pair ruled">
          <div>
            <strong>{l.name}</strong>
            <small>
              {l.qty} {l.unit} · {kg(l.grams)} at {money(l.price)}/kg
            </small>
          </div>
          <strong>{money(l.total)}</strong>
        </div>
      ))}
      <div className="pair total">
        Total <b>{money(s.total)}</b>
      </div>
      {!s.customer && (
        <>
          <div className="pair">
            Cash received <b>{money(s.cash)}</b>
          </div>
          <div className="pair">
            Change <b>{money(s.cash - s.total)}</b>
          </div>
        </>
      )}
      {s.voidedAt && <p>Cancelled {stamp(s.voidedAt)}</p>}
      <p className="sub">Demo only · No real payment</p>
      <button className="btn primary wide" onClick={go}>
        New Sale
      </button>
      {!s.voided && (
        <button className="btn danger wide" onClick={cancel}>
          Cancel Sale
        </button>
      )}
    </>
  );
}
function App() {
  const { state, status, error } = useSyncExternalStore(subscribe, getSnapshot);
  const [page, setPage] = useState<Page>("Home");
  const [modal, show] = useState<Modal | null>(null);
  const [notice, notify] = useState("");
  const [issue, fail] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, search] = useState("");
  const [todayOnly, filter] = useState(false);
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
    return <div className="loading">{error || status}</div>;
  function go(next: Page) {
    setPage(next);
    setDirty(false);
    show(null);
    fail("");
    search("");
    filter(false);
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
        go("Home");
        show({ kind: "receipt", id: getSnapshot().state!.sales[0].id });
      } else {
        show(null);
        if (!action) go("Home");
      }
      notify(
        action
          ? {
              sale: "Sale saved",
              pay: "Payment recorded",
              edit: "Rice details saved",
              deliver: "Stock added",
              void: "Sale cancelled · Stock restored",
            }[action.type]
          : "Demo data restored",
      );
    } catch (e) {
      if (action?.type === "sale") throw e;
      fail(
        e instanceof Error ? e.message : "Could not save. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const { sales, cash, customers } = summary;
  const history = todayOnly ? summary.receipts : state.sales;
  const pagesCount = Math.max(1, Math.ceil(history.length / pageSize));
  const index = Math.min(historyPage, pagesCount - 1);
  function moveHistory(next: number) {
    setHistoryPage(next);
    window.scrollTo(0, 0);
  }
  const unpaid = customers.filter((c) => c.due > 0);
  const low = state.rice.filter((r) => r.stock <= r.low);
  const stats = [
    {
      label: "Sales Today",
      value: money(sum(sales.map((s) => s.total))),
      icon: ReceiptText,
      detail: sales.length + " sales",
      to: "Sales History",
    },
    {
      label: "Cash Received",
      value: money(cash),
      icon: Banknote,
      detail: "Collected today",
    },
    {
      label: "Rice Remaining",
      value: kg(sum(state.rice.map((r) => r.stock))),
      icon: Wheat,
      detail: state.rice.length + " varieties",
      to: "Stock",
    },
    {
      label: "Unpaid Credit",
      value: money(sum(unpaid.map((c) => c.due))),
      icon: Wallet,
      detail: unpaid.length + " customers",
      to: "Credit",
    },
  ] as const;
  const date = new Date(now).toLocaleDateString("en-US", {
    timeZone: "Asia/Manila",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const online = status.startsWith("Online");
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
  function receipts(list: State["sales"]) {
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
            </small>
          </span>
          <span
            className={"badge " + (s.voided ? "red" : s.customer ? "gold" : "")}
          >
            {s.voided ? "Cancelled" : s.customer ? "Credit" : "Cash"}
          </span>
          <b className="price">{money(s.total)}</b>
          <ChevronRight size={18} />
        </button>
      ))
    ) : (
      <p className="empty">No sales yet. Choose Sell Rice to start.</p>
    );
  }
  return (
    <>
      <aside>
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
                <span>
                  {p === "Sales History" ? (
                    <>
                      <span className="desktop">Sales </span>History
                    </>
                  ) : (
                    p
                  )}
                </span>
              </button>
            );
          })}
        </nav>
        <div className="demo">
          <b>Demo Store</b>
          <small>Fictional records only</small>
        </div>
      </aside>
      <main>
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
            <button
              className={"status " + (online ? "" : "waiting")}
              onClick={() => void sync()}
              aria-live="polite"
              title="Check connection"
            >
              {online ? <CloudCheck size={19} /> : <CloudOff size={19} />}
              {status}
            </button>
            <button
              className="mobile gear"
              aria-label="Settings"
              onClick={() => nav("Settings")}
            >
              <Settings />
            </button>
          </header>
          {page === "Home" && (
            <>
              <div className="hero">
                <div>
                  <h1>Store Overview</h1>
                  <button
                    className="btn primary sell"
                    onClick={() => go("Sell Rice")}
                  >
                    <ShoppingBasket />
                    Sell Rice
                  </button>
                </div>
              </div>
              <div className="stats panel">
                {stats.map(({ label, value, icon: Icon, detail, ...rest }) => {
                  const content = (
                    <>
                      <div>
                        <Icon size={20} />
                        {label}
                      </div>
                      <b>{value}</b>
                      <small>{detail}</small>
                    </>
                  );
                  return "to" in rest ? (
                    <button
                      className="metric"
                      onClick={() => {
                        go(rest.to);
                        if (rest.to === "Sales History") filter(true);
                      }}
                      key={label}
                    >
                      {content}
                    </button>
                  ) : (
                    <div key={label} className="metric">
                      {content}
                    </div>
                  );
                })}
              </div>
              <div className="columns">
                <section className="panel">
                  <div className="section-title">
                    <h2>Recent Sales</h2>
                    <button onClick={() => go("Sales History")}>
                      View All <ArrowRight />
                    </button>
                  </div>
                  {receipts(state.sales.slice(0, 5))}
                </section>
                <section className="panel">
                  <div className="section-title">
                    <h2>Rice Stock</h2>
                    <button onClick={() => go("Stock")}>
                      Manage <ArrowRight />
                    </button>
                  </div>
                  {[...low, ...state.rice.filter((r) => r.stock > r.low)].map(
                    (r) => (
                      <button
                        className="row"
                        aria-label={
                          "Add stock to " +
                          r.name +
                          ", " +
                          kg(r.stock) +
                          " remaining"
                        }
                        key={r.id}
                        onClick={() => show({ kind: "delivery", id: r.id })}
                      >
                        <span className="grow">
                          <strong>{r.name}</strong>
                          {r.stock <= r.low && (
                            <small className="warn">Low stock</small>
                          )}
                        </span>
                        <b>{kg(r.stock)}</b>
                        <Plus size={18} />
                      </button>
                    ),
                  )}
                </section>
              </div>
            </>
          )}
          {page === "Sell Rice" && (
            <Checkout
              state={state}
              back={() => go("Home")}
              save={submit}
              onDirty={setDirty}
            />
          )}
          {page === "Stock" && (
            <>
              <h1>Stock</h1>
              <p className="sub">1 gantang = 2.25 kg</p>
              <section className="panel">
                {state.rice.map((r) => (
                  <div key={r.id} className="row stock">
                    <div className="grow">
                      <h3>{r.name}</h3>
                      <small>
                        <span>Retail {money(r.retail)}/kg</span>
                        <span className="sack">
                          Wholesale {money(r.wholesale)}/kg
                        </span>
                        <span className="sack">{kg(r.sack)}/sack</span>
                      </small>
                    </div>
                    <div>
                      <b>{kg(r.stock)}</b>
                      {r.stock <= r.low && (
                        <small className="warn">Low stock</small>
                      )}
                    </div>
                    <button
                      className="btn secondary"
                      onClick={() => show({ kind: "delivery", id: r.id })}
                    >
                      <Plus />
                      Add Stock
                    </button>
                    <button
                      className="btn secondary edit"
                      aria-label={"Edit " + r.name}
                      onClick={() => show({ kind: "edit", id: r.id })}
                    >
                      <Pencil size={18} /> Edit
                    </button>
                  </div>
                ))}
              </section>
            </>
          )}
          {page === "Credit" && (
            <>
              <h1>Customer Credit</h1>
              <p className="sub">
                {money(sum(unpaid.map((c) => c.due)))} outstanding
              </p>
              <input
                type="search"
                placeholder="Search customers"
                aria-label="Search customers"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <section className="panel mt">
                {customers
                  .filter((c) =>
                    c.name.toLowerCase().includes(query.toLowerCase()),
                  )
                  .map((c) => (
                    <button
                      className="row"
                      key={c.name}
                      onClick={() => show({ kind: "customer", id: c.name })}
                    >
                      <span className="grow">
                        <strong>{c.name}</strong>
                        <small>{c.due ? "Record Payment" : "Fully paid"}</small>
                      </span>
                      <b>{money(c.due)}</b>
                      <ChevronRight />
                    </button>
                  ))}
                {!customers.some((c) =>
                  c.name.toLowerCase().includes(query.toLowerCase()),
                ) && <p className="empty">No matching customers.</p>}
              </section>
            </>
          )}
          {page === "Sales History" && (
            <>
              <h1>Sales History</h1>
              <div className="choices">
                {["All Sales", "Today"].map((t, i) => (
                  <button
                    className={
                      "btn " + (todayOnly === !!i ? "primary" : "secondary")
                    }
                    key={t}
                    onClick={() => {
                      filter(!!i);
                      setHistoryPage(0);
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <section className="panel">
                {receipts(
                  history.slice(index * pageSize, (index + 1) * pageSize),
                )}
              </section>
              {pagesCount > 1 && (
                <div className="choices">
                  <button
                    className="btn secondary"
                    disabled={index === 0}
                    onClick={() => moveHistory(index - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    {index + 1} of {pagesCount}
                  </span>
                  <button
                    className="btn secondary"
                    disabled={index + 1 >= pagesCount}
                    onClick={() => moveHistory(index + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
          {page === "Settings" && (
            <>
              <h1>Settings</h1>
              <section className="panel settings">
                <h2>Prices & Sack Weights</h2>
                <p>Manage each rice variety in Stock.</p>
                <button className="btn secondary" onClick={() => go("Stock")}>
                  <Wheat />
                  Manage Stock
                </button>
                <hr />
                <h2>Online Copy</h2>
                <p>{status}. Only changes saved online can be recovered.</p>
                <button className="btn secondary" onClick={() => void sync()}>
                  <RefreshCw />
                  Try Again
                </button>
                <hr />
                <Recovery
                  state={state}
                  done={() => {
                    go("Home");
                    notify(
                      "Records recovered. Save a new recovery code in Settings.",
                    );
                  }}
                />
                <hr />
                <h2>Demo Store</h2>
                <p>Use fictional names only. No real payments are processed.</p>
                <button
                  className="btn danger"
                  onClick={() => show({ kind: "reset" })}
                >
                  Restore Demo Data
                </button>
              </section>
            </>
          )}
        </div>
      </main>
      {!modal && toast}
      {modal && (
        <Dialog key={modal.kind} close={close}>
          {modal.kind === "receipt" && sale ? (
            <Receipt
              sale={sale}
              go={() => go("Sell Rice")}
              cancel={() => show({ kind: "void", id: sale.id })}
            />
          ) : modal.kind === "customer" ||
            modal.kind === "edit" ||
            modal.kind === "delivery" ? (
            <Forms state={state} form={modal} submit={submit} />
          ) : (
            <>
              <h2>
                {modal.kind === "leave"
                  ? "Leave checkout?"
                  : modal.kind === "reset"
                    ? "Restore demo data?"
                    : "Cancel this sale?"}
              </h2>
              <p className="sub">
                {modal.kind === "leave"
                  ? "Your unsaved sale will be discarded."
                  : modal.kind === "reset"
                    ? "This replaces all sales, payments, prices and stock on this device and its online copy with the original sample records. This cannot be undone."
                    : "This restores the rice and reverses the sale amount. The receipt stays in history."}
              </p>
              <div className="choices">
                <button className="btn secondary" onClick={close}>
                  Go Back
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
                    ? "Discard Sale"
                    : modal.kind === "reset"
                      ? "Restore Data"
                      : "Yes, Cancel Sale"}
                </button>
              </div>
            </>
          )}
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
