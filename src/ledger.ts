import { createId } from "./id";
import { day as manilaDay } from "./format";
import { demoHistory, historyDays, type Entry } from "./demoHistory";
export type Method = "Cash" | "GCash" | "Maya";
export const methods: Method[] = ["Cash", "GCash", "Maya"];
export type Rice = {
  /** Supplier cost per kilo in centavos. Optional for older records. */
  cost?: number;
  archived?: boolean;
  id: string;
  name: string;
  legacyMovementName?: string;
  retail: number;
  wholesale: number;
  sack: number;
  /** Price of one full sack in centavos. Missing means kilos times price. */
  sackPrice?: number;
  low: number;
  stock: number;
};

/** Units with a weight. Deliveries and removals use these. */
export type Measure = "Kilo" | "Gantang" | "Sack";
/** "Peso" sells by amount: the quantity is pesos and the weight follows. */
export type Unit = Measure | "Peso";

export type Line = {
  riceId: string;
  name: string;
  unit: Unit;
  qty: number;
  grams: number;
  price: number;
  total: number;
  /** Cost per kilo in centavos when the sale was recorded. */
  cost?: number;
  /** Price of one sack when the variety had its own sack price. */
  sackPrice?: number;
};

export type Sale = {
  id: string;
  at: number;
  lines: Line[];
  total: number;
  cash: number;
  customer: string | null;
  wholesale: boolean;
  voided: boolean;
  voidedAt?: number;
  paymentCountAtSale?: number;
  /** How the sale or the down payment was paid. Missing means Cash. */
  method?: Method;
  reference?: string;
  /** Peso discount in centavos, already taken off the total. */
  discount?: number;
  /** Set when the discount is the Senior or PWD discount. */
  senior?: boolean;
  /** Senior or PWD ID number shown by the customer. */
  seniorId?: string;
};

export type Payment = {
  id: string;
  at: number;
  customer: string;
  /** Negative only on an entry that cancels another payment. */
  amount: number;
  method?: Method;
  /** The payment this entry cancels. Entries are never edited or removed. */
  reverses?: string;
};

export type StockMovement = {
  id: string;
  at: number;
  riceId: string;
  riceName?: string;
  grams: number;
  type: "opening" | "delivery" | "sale" | "void" | "removal";
  reason?: string;
  saleId?: string;
  supplier?: string;
  /** Total paid for a delivery in centavos. */
  cost?: number;
  /** The delivery was paid with cash from the drawer. */
  fromDrawer?: boolean;
};

export type Expense = {
  id: string;
  at: number;
  category: string;
  note?: string;
  amount: number;
  voidedAt?: number;
};

export type Closing = {
  id: string;
  at: number;
  day: string;
  opening: number;
  expected: number;
  counted: number;
  note?: string;
  voidedAt?: number;
};

export type Profile = {
  name: string;
  phone?: string;
  /** Credit limit in centavos. */
  limit?: number;
  /** Days before an unpaid credit sale is overdue. */
  terms?: number;
  /** Removed from the customer list. Receipts keep the name. */
  archived?: boolean;
};

export type Shop = {
  name: string;
  address?: string;
  phone?: string;
  footer?: string;
  /** SHA-256 hex of the owner PIN. */
  pin?: string;
};

/** Something that happened while records of two devices were joined. */
export type Notice = {
  id: string;
  at: number;
  /** An English phrase with {slots}. The screen translates it. */
  text: string;
  slots: Record<string, string>;
};

export type State = {
  rice: Rice[];
  sales: Sale[];
  payments: Payment[];
  customers: string[];
  movements: StockMovement[];
  expenses?: Expense[];
  closings?: Closing[];
  profiles?: Profile[];
  shop?: Shop;
  notices?: Notice[];
};

export const expenseCategories = [
  "Delivery",
  "Labor",
  "Rent",
  "Utilities",
  "Supplies",
  "Other",
];

export type Action =
  | {
      type: "sale";
      lines: Line[];
      cash: number;
      customer: string | null;
      newCustomer?: boolean;
      wholesale: boolean;
      method?: Method;
      reference?: string;
      discount?: number;
      senior?: boolean;
      seniorId?: string;
    }
  | { type: "pay"; customer: string; amount: number; method?: Method }
  | { type: "voidPayment" | "voidExpense" | "voidClosing"; id: string }
  | { type: "removeCustomer"; name: string }
  | {
      type: "deliver";
      riceId: string;
      grams: number;
      supplier?: string;
      cost?: number;
      fromDrawer?: boolean;
    }
  | { type: "expense"; category: string; note?: string; amount: number }
  | {
      type: "close";
      day: string;
      opening: number;
      counted: number;
      note?: string;
      /** The amount shown when the day was closed. */
      expected?: number;
    }
  | { type: "profile"; profile: Profile; isNew?: boolean }
  | { type: "shop"; shop: Shop }
  | {
      type: "addRice";
      rice: Omit<Rice, "id" | "archived" | "legacyMovementName">;
    }
  | { type: "removeStock"; riceId: string; grams: number; reason: string }
  | { type: "archive" | "restoreRice"; riceId: string }
  /** `was` is the variety before the edit, so only real changes are saved. */
  | { type: "edit"; rice: Rice; was?: Rice }
  | { type: "dismissNotice"; id: string }
  | { type: "void"; id: string };

/** An error whose message can be translated and then filled in. */
export function problem(text: string, slots: Record<string, string>) {
  const filled = text.replace(/\{(\w+)\}/g, (_, key: string) => slots[key]);
  return Object.assign(new Error(filled), { text, slots });
}

const validInteger = (value: number, min = 1) =>
  Number.isSafeInteger(value) && value >= min;

function riceById(state: State, id: string, allowArchived = false): Rice {
  const rice = state.rice.find((item) => item.id === id);
  if (!rice) throw new Error("Choose a rice variety.");
  if (rice.archived && !allowArchived)
    throw new Error("Restore this rice variety before using it.");
  return rice;
}

/** Line total in centavos. Backups are checked with the same rule. */
export function lineTotal({
  unit,
  qty,
  grams,
  price,
  sackPrice,
}: Pick<Line, "unit" | "qty" | "grams" | "price" | "sackPrice">): number {
  if (unit === "Peso") return Math.round(qty * 100);
  if (unit === "Sack" && sackPrice) return Math.round(qty * sackPrice);
  return Number((BigInt(grams) * BigInt(price) + 500n) / 1_000n);
}

/** Whole grams that a peso amount buys at a price per kilo. */
export const gramsFor = (cents: number, price: number) =>
  Math.round((cents * 1_000) / price);

export function line(
  rice: Rice,
  unit: Unit,
  qty: number,
  wholesale: boolean,
): Line {
  if (!Number.isFinite(qty) || qty <= 0)
    throw new Error("Enter a quantity above zero.");
  const price = wholesale ? rice.wholesale : rice.retail;
  if (!validInteger(price))
    throw new Error("Set a valid rice price before selling.");
  const cost = rice.cost ? { cost: rice.cost } : {};
  if (unit === "Peso") {
    const total = Math.round(qty * 100);
    const grams = gramsFor(total, price);
    if (Math.abs(qty * 100 - total) > 1e-7 || !validInteger(grams))
      throw new Error("Enter a peso amount, such as 50 or 50.50.");
    if (!validInteger(total * 1_000))
      throw new Error("Enter a quantity with a valid sale total.");
    return {
      riceId: rice.id,
      name: rice.name,
      unit,
      qty,
      grams,
      price,
      total,
      ...cost,
    };
  }
  const unitGrams = { Kilo: 1_000, Gantang: 2_250, Sack: rice.sack }[unit];
  if (!validInteger(unitGrams))
    throw new Error("Choose a valid rice measurement.");
  const weight = unitGrams * qty;
  const grams = Math.round(weight);
  // A quarter gantang is 562.5 g, so a gantang may round to the nearest gram.
  const rounding = unit === "Gantang" ? 0.5 : 0;
  if (!validInteger(grams) || Math.abs(weight - grams) > rounding + 1e-7) {
    throw new Error(
      "Enter a quantity that can be measured to the nearest whole gram.",
    );
  }
  const sackPrice = unit === "Sack" ? rice.sackPrice : undefined;
  const total = lineTotal({ unit, qty, grams, price, sackPrice });
  if (!validInteger(total))
    throw new Error("Enter a quantity with a valid sale total.");
  return {
    riceId: rice.id,
    name: rice.name,
    unit,
    qty,
    grams,
    price,
    total,
    ...cost,
    ...(sackPrice ? { sackPrice } : {}),
  };
}

/** 5% off basic goods, up to ₱125 a week, under DTI-DA-DOE JAO 24-02. */
export const seniorDiscount = (subtotal: number) =>
  Math.min(Math.round(subtotal * 0.05), 12_500);

/** Payments that still count: cancelled ones and their reversals are out. */
export function livePayments(payments: Payment[]) {
  const reversed = new Set(payments.map((p) => p.reverses).filter(Boolean));
  return payments.filter((p) => !p.reverses && !reversed.has(p.id));
}

/** Cost per kilo after a delivery, averaged with the stock on hand. */
export function averageCost(rice: Rice, grams: number, paid: number) {
  const known = rice.cost && rice.stock > 0;
  const value = known ? rice.stock * rice.cost! : 0;
  const weight = grams + (known ? rice.stock : 0);
  return Math.max(1, Math.round((value + paid * 1_000) / weight));
}

export function balance(state: State, customer: string): number {
  const sales = state.sales
    .filter((sale) => sale.customer === customer && !sale.voided)
    .reduce((sum, sale) => sum + sale.total - sale.cash, 0);
  const paid = state.payments
    .filter((payment) => payment.customer === customer)
    .reduce((sum, payment) => sum + payment.amount, 0);
  return sales - paid;
}

/**
 * Money movement for one Manila day. Expenses are paid from the drawer.
 * A sale cancelled on a later day is refunded on that later day, so a day
 * that was already counted and closed keeps its numbers.
 */
export function drawer(state: State, on: string) {
  let cash = 0;
  let wallet = 0;
  let expenses = 0;
  let supplies = 0;
  for (const sale of state.sales) {
    const amount = sale.customer ? sale.cash : sale.total;
    const received = manilaDay(sale.at) === on ? amount : 0;
    const refunded =
      sale.voided && manilaDay(sale.voidedAt ?? sale.at) === on ? amount : 0;
    if ((sale.method ?? "Cash") === "Cash") cash += received - refunded;
    else wallet += received - refunded;
  }
  // A cancelled payment or expense was a typing mistake, not a refund.
  for (const payment of livePayments(state.payments)) {
    if (manilaDay(payment.at) !== on) continue;
    if ((payment.method ?? "Cash") === "Cash") cash += payment.amount;
    else wallet += payment.amount;
  }
  for (const expense of state.expenses ?? [])
    if (!expense.voidedAt && manilaDay(expense.at) === on)
      expenses += expense.amount;
  for (const movement of state.movements)
    if (movement.fromDrawer && manilaDay(movement.at) === on)
      supplies += movement.cost ?? 0;
  return { cash, wallet, expenses, supplies };
}

/** Gross profit of one sale in centavos, or null when a line has no cost. */
export function profit(sale: Sale): number | null {
  let cost = 0;
  for (const item of sale.lines) {
    if (!item.cost) return null;
    cost += Number((BigInt(item.grams) * BigInt(item.cost) + 500n) / 1_000n);
  }
  return sale.total - cost;
}

const clean = (text: string | undefined) =>
  (text ?? "").trim().replace(/\s+/g, " ");

export function findCustomer(state: State, input: string) {
  const normalized = input.trim().replace(/\s+/g, " ").toLowerCase();
  return state.customers.find(
    (customer) => customer.toLowerCase() === normalized,
  );
}

/**
 * Customers to show in lists. A removed customer is hidden, and so is one
 * that only exists because of a sale that was cancelled.
 */
export function activeCustomers(state: State) {
  const removed = new Set<string>();
  const known = new Set(state.payments.map((p) => p.customer));
  for (const p of state.profiles ?? [])
    (p.archived ? removed : known).add(p.name);
  const cancelled = new Set<string>();
  for (const s of state.sales)
    if (s.customer) (s.voided ? cancelled : known).add(s.customer);
  return state.customers.filter(
    (name) => !removed.has(name) && (known.has(name) || !cancelled.has(name)),
  );
}

/** Puts a removed customer back in the list when the name is used again. */
const relist = (profiles: Profile[] | undefined, name: string | null) =>
  profiles?.map((p) => {
    if (p.name !== name || !p.archived) return p;
    const listed = { ...p };
    delete listed.archived;
    return listed;
  });

/** Rice cannot stay archived while it has stock, or owes stock. */
const reopened = (rice: Rice): Rice =>
  rice.archived && rice.stock !== 0 ? { ...rice, archived: false } : rice;

function recordSale(
  state: State,
  action: Extract<Action, { type: "sale" }>,
  id: string,
  at: number,
  done: boolean,
): State {
  if (action.lines.length === 0)
    throw new Error("Add rice to this sale first.");

  const sold = new Map<string, number>();
  const lines = action.lines.map((item) => {
    const rice = riceById(state, item.riceId, done);
    // A finished sale keeps the price the customer paid.
    const current = done
      ? item
      : line(rice, item.unit, item.qty, action.wholesale);
    if (
      current.grams !== item.grams ||
      current.price !== item.price ||
      current.total !== item.total
    ) {
      throw new Error(
        "The rice price or weight changed. Review the sale before saving.",
      );
    }
    const grams = current.grams + (sold.get(rice.id) ?? 0);
    if (!done && grams > rice.stock)
      throw problem("There is not enough {name} in stock.", {
        name: rice.name,
      });
    sold.set(rice.id, grams);
    return current;
  });

  const subtotal = lines.reduce((sum, item) => sum + item.total, 0);
  if (!validInteger(subtotal)) throw new Error("The sale total is too large.");
  const discount = action.discount ?? 0;
  if (!validInteger(discount, 0) || discount >= subtotal)
    throw new Error("Enter a discount smaller than the sale total.");
  const seniorId = clean(action.seniorId);
  if (action.senior) {
    if (action.wholesale || !discount || discount > seniorDiscount(subtotal))
      throw new Error("The Senior/PWD discount is 5%, up to ₱125 a week.");
    if (!seniorId || seniorId.length > 40)
      throw new Error("Enter the Senior or PWD ID number.");
  }
  const total = subtotal - discount;
  const method = action.method ?? "Cash";
  if (!methods.includes(method)) throw new Error("Choose a payment method.");
  const reference = action.reference?.trim() ?? "";
  if (reference.length > 40)
    throw new Error("Keep the reference number under 40 characters.");
  const name = action.customer?.trim().replace(/\s+/g, " ");
  if (action.customer !== null && (!name || name.length > 60)) {
    throw new Error("Enter a customer name between 1 and 60 characters.");
  }
  const existing = name ? findCustomer(state, name) : undefined;
  if (
    !done &&
    action.newCustomer &&
    existing &&
    activeCustomers(state).includes(existing)
  ) {
    throw new Error(
      "This name already exists. Choose the existing customer or use a distinct name.",
    );
  }
  const customer = existing ?? name ?? null;
  if (customer === null && !validInteger(action.cash, total)) {
    throw new Error("Cash received must cover the sale total.");
  }
  if (customer && (!validInteger(action.cash, 0) || action.cash >= total)) {
    throw new Error("A down payment must be less than the sale total.");
  }
  if (customer && !Number.isSafeInteger(balance(state, customer) + total)) {
    throw new Error("The customer balance is too large.");
  }

  // A credit sale records a method only when something was paid.
  const paid = customer === null || action.cash > 0;
  const sale: Sale = {
    id,
    at,
    lines,
    total,
    cash: action.cash,
    customer,
    ...(discount ? { discount } : {}),
    ...(action.senior ? { senior: true, seniorId } : {}),
    ...(paid && method !== "Cash" ? { method } : {}),
    ...(paid && reference ? { reference } : {}),
    ...(customer
      ? {
          paymentCountAtSale: state.payments.filter(
            (p) => p.customer === customer,
          ).length,
        }
      : {}),
    wholesale: action.wholesale,
    voided: false,
  };
  const movements: StockMovement[] = [...sold].map(([riceId, grams]) => ({
    id: `${id}:${riceId}`,
    at,
    riceId,
    riceName: riceById(state, riceId).name,
    grams: -grams,
    type: "sale",
    saleId: id,
  }));
  return {
    ...state,
    rice: state.rice.map((rice) =>
      sold.has(rice.id)
        ? reopened({ ...rice, stock: rice.stock - (sold.get(rice.id) ?? 0) })
        : rice,
    ),
    customers:
      customer && !existing ? [...state.customers, customer] : state.customers,
    ...(state.profiles ? { profiles: relist(state.profiles, customer) } : {}),
    sales: [sale, ...state.sales],
    movements: [...movements, ...state.movements],
  };
}

function voidSale(state: State, saleId: string, id: string, at: number): State {
  const sale = state.sales.find((item) => item.id === saleId);
  if (!sale || sale.voided)
    throw new Error("This sale is unavailable or already cancelled.");
  if (sale.customer !== null) {
    // Payments are append-only. Device time can change between offline transactions.
    const payments = state.payments.filter((p) => p.customer === sale.customer);
    const live = new Set(livePayments(payments));
    const later =
      sale.paymentCountAtSale === undefined
        ? payments.filter((p) => p.at >= sale.at)
        : payments.slice(0, payments.length - sale.paymentCountAtSale);
    const receivedPayment = later.some((p) => live.has(p));
    if (
      receivedPayment ||
      balance(state, sale.customer) < sale.total - sale.cash
    )
      throw new Error(
        "This customer has paid since this sale. Leave the receipt unchanged.",
      );
  }

  const returned = new Map<string, number>();
  for (const item of sale.lines) {
    const rice = riceById(state, item.riceId, true);
    if (!Number.isSafeInteger(rice.stock) || !validInteger(item.grams)) {
      throw new Error(
        "Cannot cancel this sale because the stock record is invalid.",
      );
    }
    returned.set(item.riceId, (returned.get(item.riceId) ?? 0) + item.grams);
  }
  const movements: StockMovement[] = [...returned].map(([riceId, grams]) => ({
    id: `${id}:${riceId}`,
    at,
    riceId,
    riceName: riceById(state, riceId, true).name,
    grams,
    type: "void",
    saleId,
  }));
  return {
    ...state,
    sales: state.sales.map((item) =>
      item.id === saleId ? { ...item, voided: true, voidedAt: at } : item,
    ),
    rice: state.rice.map((rice) => {
      if (!returned.has(rice.id)) return rice;
      const stock = rice.stock + (returned.get(rice.id) ?? 0);
      if (!Number.isSafeInteger(stock))
        throw new Error("Cancelling would make the stock too large.");
      return { ...rice, stock, ...(rice.archived ? { archived: false } : {}) };
    }),
    movements: [...movements, ...state.movements],
  };
}

/**
 * Applies one change. `done` is for a change another device already made at the
 * counter: the rice left and the money moved, so it is recorded even when the
 * stock or the balance no longer allows it.
 */
export function apply(
  state: State,
  action: Action,
  {
    id = createId(),
    at = Date.now(),
    done = false,
  }: { id?: string; at?: number; done?: boolean } = {},
): State {
  switch (action.type) {
    case "dismissNotice":
      return {
        ...state,
        notices: (state.notices ?? []).filter((n) => n.id !== action.id),
      };
    case "sale":
      return recordSale(state, action, id, at, done);
    case "pay": {
      const owed = balance(state, action.customer);
      if (
        !validInteger(action.amount) ||
        !state.customers.includes(action.customer) ||
        (!done && action.amount > owed)
      ) {
        throw new Error(
          "Enter a payment above zero and no more than the balance.",
        );
      }
      const method = action.method ?? "Cash";
      if (!methods.includes(method))
        throw new Error("Choose a payment method.");
      const payment: Payment = {
        id,
        at,
        customer: action.customer,
        amount: action.amount,
        ...(method !== "Cash" ? { method } : {}),
      };
      return { ...state, payments: [payment, ...state.payments] };
    }
    case "voidPayment": {
      const payment = livePayments(state.payments).find(
        (p) => p.id === action.id,
      );
      if (!payment) throw new Error("This entry was already cancelled.");
      // Keep both entries, so the cloud copy only ever receives new ones.
      const reversal: Payment = {
        id,
        at,
        customer: payment.customer,
        amount: -payment.amount,
        ...(payment.method ? { method: payment.method } : {}),
        reverses: payment.id,
      };
      return { ...state, payments: [reversal, ...state.payments] };
    }
    case "voidExpense":
    case "voidClosing": {
      const key = action.type === "voidExpense" ? "expenses" : "closings";
      const entries: (Expense | Closing)[] = state[key] ?? [];
      if (!entries.some((e) => e.id === action.id && !e.voidedAt))
        throw new Error("This entry was already cancelled.");
      return {
        ...state,
        [key]: entries.map((e) =>
          e.id === action.id ? { ...e, voidedAt: at } : e,
        ),
      };
    }
    case "removeCustomer": {
      if (!activeCustomers(state).includes(action.name))
        throw new Error("This customer is unavailable.");
      if (balance(state, action.name) !== 0)
        throw new Error("Collect the balance before removing this customer.");
      const profile = state.profiles?.find((p) => p.name === action.name);
      return {
        ...state,
        profiles: [
          ...(state.profiles ?? []).filter((p) => p.name !== action.name),
          { ...profile, name: action.name, archived: true },
        ],
      };
    }
    case "archive":
    case "restoreRice": {
      const rice = riceById(state, action.riceId, true);
      const archive = action.type === "archive";
      if (archive === !!rice.archived)
        throw new Error("This variety already has that status.");
      if (rice.stock !== 0)
        throw new Error(
          "Record the remaining stock before archiving this variety.",
        );
      return {
        ...state,
        rice: state.rice.map((r) =>
          r.id === rice.id ? { ...r, archived: archive } : r,
        ),
      };
    }
    case "removeStock":
    case "deliver": {
      const rice = riceById(state, action.riceId, done);
      const removing = action.type === "removeStock";
      const reason = removing ? action.reason.trim() : "";
      if (removing && (!reason || reason.length > 150))
        throw new Error("Enter a reason for removing stock.");
      const grams = removing ? -action.grams : action.grams;
      const stock = rice.stock + grams;
      // Stock can be below zero after two devices sold the same rice offline.
      if (
        !validInteger(action.grams) ||
        !Number.isSafeInteger(stock) ||
        (removing && !done && stock < 0)
      )
        throw new Error("Check the quantity and available stock.");
      const supplier = action.type === "deliver" ? clean(action.supplier) : "";
      const paid = action.type === "deliver" ? (action.cost ?? 0) : 0;
      if (supplier.length > 60)
        throw new Error("Keep the supplier name under 60 characters.");
      if (!validInteger(paid, 0))
        throw new Error("Enter a valid delivery cost.");
      // A priced delivery updates the average cost per kilo used for profit.
      const cost = paid ? averageCost(rice, action.grams, paid) : undefined;
      const fromDrawer = action.type === "deliver" && !!action.fromDrawer;
      return {
        ...state,
        rice: state.rice.map((item) =>
          item.id === rice.id
            ? reopened({ ...item, stock, ...(cost ? { cost } : {}) })
            : item,
        ),
        movements: [
          {
            id,
            at,
            riceId: rice.id,
            riceName: rice.name,
            grams,
            type: removing ? "removal" : "delivery",
            ...(removing ? { reason } : {}),
            ...(supplier ? { supplier } : {}),
            ...(paid ? { cost: paid } : {}),
            ...(paid && fromDrawer ? { fromDrawer } : {}),
          },
          ...state.movements,
        ],
      };
    }
    case "addRice":
    case "edit": {
      const original =
        action.type === "edit" ? riceById(state, action.rice.id) : null;
      const was = action.type === "edit" ? action.was : undefined;
      // Another device may have changed the other fields in the meantime.
      const pick = <K extends keyof Rice>(key: K): Rice[K] =>
        original && was && was[key] === (action.rice as Rice)[key]
          ? original[key]
          : (action.rice as Rice)[key];
      const retail = pick("retail");
      const wholesale = pick("wholesale");
      const sack = pick("sack");
      const low = pick("low");
      const sackPrice = pick("sackPrice");
      if (sackPrice !== undefined && !validInteger(sackPrice))
        throw new Error("Enter a sack price above zero or leave it blank.");
      const cost = pick("cost");
      if (cost !== undefined && !validInteger(cost))
        throw new Error("Enter a cost per kilo above zero or leave it blank.");
      const name = pick("name").trim().replace(/\s+/g, " ");
      const duplicate = state.rice.find(
        (item) =>
          item.id !== original?.id &&
          item.name.trim().replace(/\s+/g, " ").toLowerCase() ===
            name.toLowerCase(),
      );
      if (duplicate?.archived)
        throw new Error(
          "That rice variety is archived. Open Archived in Stock to restore it.",
        );
      if (duplicate)
        throw new Error("That rice name already exists. Choose another name.");
      if (!name || name.length > 60)
        throw new Error("Enter a rice name between 1 and 60 characters.");
      if (
        ![retail, wholesale, sack].every((value) => validInteger(value)) ||
        !validInteger(low, 0)
      ) {
        throw new Error("Enter valid prices, sack weight and low-stock level.");
      }
      if (!original) {
        const stock = action.rice.stock;
        if (!validInteger(stock, 0))
          throw new Error("Enter an opening weight of zero or more.");
        const rice: Rice = {
          id,
          name,
          retail,
          wholesale,
          sack,
          low,
          stock,
          ...(cost ? { cost } : {}),
          ...(sackPrice ? { sackPrice } : {}),
        };
        return {
          ...state,
          rice: [...state.rice, rice],
          movements: [
            {
              id: "opening:" + id,
              at,
              riceId: id,
              riceName: name,
              grams: stock,
              type: "opening",
            },
            ...state.movements,
          ],
        };
      }
      const rice: Rice = { ...original, name, retail, wholesale, sack, low };
      if (cost) rice.cost = cost;
      else delete rice.cost;
      if (sackPrice) rice.sackPrice = sackPrice;
      else delete rice.sackPrice;
      // Keep the first known name for old movements that lack their own.
      if (name !== original.name && !rice.legacyMovementName)
        rice.legacyMovementName = original.name;
      return {
        ...state,
        rice: state.rice.map((item) => (item.id === rice.id ? rice : item)),
      };
    }
    case "void":
      return voidSale(state, action.id, id, at);
    case "expense": {
      const category = clean(action.category);
      const note = clean(action.note);
      if (!category || category.length > 40)
        throw new Error("Choose an expense category.");
      if (note.length > 120)
        throw new Error("Keep the expense note under 120 characters.");
      if (!validInteger(action.amount))
        throw new Error("Enter an expense amount above zero.");
      const expense: Expense = {
        id,
        at,
        category,
        amount: action.amount,
        ...(note ? { note } : {}),
      };
      return { ...state, expenses: [expense, ...(state.expenses ?? [])] };
    }
    case "close": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(action.day))
        throw new Error("Choose a valid day to close.");
      if (
        action.expected !== undefined &&
        !Number.isSafeInteger(action.expected)
      )
        throw new Error("Enter the starting cash and the counted cash.");
      if (!validInteger(action.opening, 0) || !validInteger(action.counted, 0))
        throw new Error("Enter the starting cash and the counted cash.");
      const note = clean(action.note);
      if (note.length > 150)
        throw new Error("Keep the closing note under 150 characters.");
      const flow = drawer(state, action.day);
      const closing: Closing = {
        id,
        at,
        day: action.day,
        opening: action.opening,
        expected:
          action.expected ??
          action.opening + flow.cash - flow.expenses - flow.supplies,
        counted: action.counted,
        ...(note ? { note } : {}),
      };
      return { ...state, closings: [closing, ...(state.closings ?? [])] };
    }
    case "profile": {
      const name = clean(action.profile.name);
      if (!name || name.length > 60)
        throw new Error("Enter a customer name between 1 and 60 characters.");
      const existing = findCustomer(state, name);
      if (action.isNew && existing && activeCustomers(state).includes(existing))
        throw new Error("This customer already exists.");
      if (!action.isNew && existing !== name)
        throw new Error("This customer is unavailable.");
      const phone = clean(action.profile.phone);
      if (phone && !/^[0-9+() -]{7,20}$/.test(phone))
        throw new Error("Enter a phone number like 0917 123 4567.");
      const { limit, terms } = action.profile;
      if (limit !== undefined && !validInteger(limit))
        throw new Error("Enter a credit limit above zero or leave it blank.");
      if (terms !== undefined && (!validInteger(terms) || terms > 365))
        throw new Error("Enter payment terms from 1 to 365 days.");
      const profile: Profile = {
        name: existing ?? name,
        ...(phone ? { phone } : {}),
        ...(limit ? { limit } : {}),
        ...(terms ? { terms } : {}),
      };
      return {
        ...state,
        customers: existing ? state.customers : [...state.customers, name],
        profiles: [
          ...(state.profiles ?? []).filter((p) => p.name !== profile.name),
          profile,
        ],
      };
    }
    case "shop": {
      const name = clean(action.shop.name);
      const address = clean(action.shop.address);
      const phone = clean(action.shop.phone);
      const footer = clean(action.shop.footer);
      const pin = action.shop.pin;
      if (!name || name.length > 60)
        throw new Error("Enter a store name between 1 and 60 characters.");
      if (address.length > 120 || footer.length > 120 || phone.length > 20)
        throw new Error("Shorten the address, phone or receipt message.");
      if (pin !== undefined && !/^[0-9a-f]{64}$/.test(pin))
        throw new Error("The owner PIN could not be saved.");
      const shop: Shop = {
        name,
        ...(address ? { address } : {}),
        ...(phone ? { phone } : {}),
        ...(footer ? { footer } : {}),
        ...(pin ? { pin } : {}),
      };
      return { ...state, shop };
    }
  }
}

/** Customer details, with the balance and the age of the oldest unpaid credit. */
export function account(state: State, name: string, now = Date.now()) {
  const profile = state.profiles?.find((p) => p.name === name);
  const due = balance(state, name);
  // Payments settle the oldest credit first.
  let paid = state.payments
    .filter((p) => p.customer === name)
    .reduce((sum, p) => sum + p.amount, 0);
  let oldest: number | null = null;
  const credit = state.sales
    .filter((s) => s.customer === name && !s.voided)
    .sort((a, b) => a.at - b.at);
  for (const sale of credit) {
    const owed = sale.total - sale.cash;
    if (paid >= owed) {
      paid -= owed;
      continue;
    }
    oldest = sale.at;
    break;
  }
  // Calendar days, so a customer is not late only from a certain hour.
  const days =
    oldest === null
      ? 0
      : (Date.parse(manilaDay(now)) - Date.parse(manilaDay(oldest))) /
        86_400_000;
  const overdue = !!profile?.terms && due > 0 && days > profile.terms;
  /** Days past the date the customer promised to pay. */
  const late = overdue ? days - profile!.terms! : 0;
  return { profile, due, days, overdue, late };
}

/**
 * `account` for many customers at once, with the time of the last sale or
 * payment. It reads the sales one time, not one time for each customer.
 */
export function accounts(state: State, names: string[], now = Date.now()) {
  const own = new Map(
    names.map((name) => [
      name,
      { sales: [] as Sale[], payments: [] as Payment[] },
    ]),
  );
  for (const sale of state.sales)
    if (sale.customer) own.get(sale.customer)?.sales.push(sale);
  for (const payment of state.payments)
    own.get(payment.customer)?.payments.push(payment);
  return new Map(
    names.map((name) => {
      const records = own.get(name)!;
      const last = Math.max(
        0,
        ...records.sales.filter((s) => !s.voided).map((s) => s.at),
        ...records.payments.map((p) => p.at),
      );
      return [name, { ...account({ ...state, ...records }, name, now), last }];
    }),
  );
}

/** A ledger with nothing in it yet. */
export const emptyShop = (): State => ({
  rice: [],
  sales: [],
  payments: [],
  customers: [],
  movements: [],
  expenses: [],
  closings: [],
  profiles: [],
});

/** A clean ledger for the owner's own shop, without the sample records. */
export function openShop(
  shop: Shop,
  varieties: Extract<Action, { type: "addRice" }>["rice"][],
  at = Date.now(),
): State {
  if (!varieties.length) throw new Error("Add at least one rice variety.");
  return varieties.reduce(
    (state, rice) => apply(state, { type: "addRice", rice }, { at }),
    apply(emptyShop(), { type: "shop", shop }),
  );
}

const hour = 3_600_000;
const day = 24 * hour;

export function seed(now = Date.now()): State {
  const manilaOffset = 8 * hour;
  const manilaMidnight =
    Math.floor((now + manilaOffset) / day) * day - manilaOffset;
  const openingAt = manilaMidnight - (historyDays + 1) * day + 7 * hour;
  // Weights here are before the hand-written samples below.
  const rice: Rice[] = [
    {
      id: "dinorado",
      cost: 5_000,
      name: "Dinorado",
      retail: 6_000,
      wholesale: 5_600,
      sack: 50_000,
      low: 20_000,
      stock: 109_250,
    },
    {
      id: "sinandomeng",
      cost: 4_600,
      name: "Sinandomeng",
      retail: 5_500,
      wholesale: 5_100,
      sack: 50_000,
      low: 15_000,
      stock: 15_000,
    },
    {
      id: "jasmine",
      cost: 5_400,
      name: "Jasmine",
      retail: 6_500,
      wholesale: 6_100,
      sack: 25_000,
      low: 25_000,
      stock: 287_000,
    },
    {
      id: "regular",
      cost: 4_000,
      name: "Regular Milled",
      retail: 4_800,
      wholesale: 4_500,
      sack: 50_000,
      sackPrice: 230_000,
      low: 20_000,
      stock: 120_000,
    },
    {
      id: "premium",
      cost: 4_800,
      name: "Premium Quality",
      retail: 5_800,
      wholesale: 5_400,
      sack: 25_000,
      low: 20_000,
      stock: 131_750,
    },
  ];
  const history = demoHistory(rice, manilaMidnight);
  /** Cash from the generated sales, which a closing must also count. */
  const historyCash = (daysAgo: number) =>
    history.entries.reduce((sum, { at, action }) => {
      const on = manilaDay(at) === manilaDay(manilaMidnight - daysAgo * day);
      return on && action.type === "sale" && action.method === "Cash"
        ? sum + action.cash
        : sum;
    }, 0);
  const opening: State = {
    rice: history.opening,
    sales: [],
    payments: [],
    customers: ["Aling Nena", "Mang Tony", "Ate Liza"],
    shop: {
      name: "Demo Bigasan",
      address: "Sample St., Barangay Uno",
      phone: "0900 000 0000",
      footer: "Salamat po! Balik po kayo.",
    },
    profiles: [
      { name: "Aling Nena", phone: "0900 000 0001", limit: 300_000, terms: 15 },
      { name: "Mang Tony", phone: "0900 000 0002", limit: 200_000, terms: 1 },
      { name: "Ate Liza", phone: "0900 000 0003", limit: 150_000, terms: 15 },
    ],
    movements: history.opening.map((item) => ({
      id: `opening:${item.id}`,
      at: openingAt,
      riceId: item.id,
      riceName: item.name,
      grams: item.stock,
      type: "opening",
    })),
  };
  const entries: Entry[] = [
    ...history.entries,
    // The last week has a few hand-written sales on top of the history.
    {
      id: "demo-sale-w1",
      at: manilaMidnight - 6 * day + 9 * hour,
      action: {
        type: "sale",
        lines: [line(rice[2], "Sack", 1, true)],
        cash: 152_500,
        customer: null,
        wholesale: true,
      },
    },
    {
      id: "demo-sale-w2",
      at: manilaMidnight - 5 * day + 10 * hour,
      action: {
        type: "sale",
        lines: [line(rice[0], "Kilo", 5, false)],
        cash: 30_000,
        customer: null,
        wholesale: false,
        method: "GCash",
        reference: "1012 345 678901",
      },
    },
    {
      id: "demo-sale-w3",
      at: manilaMidnight - 4 * day + 8 * hour,
      action: {
        type: "sale",
        lines: [line(rice[3], "Kilo", 10, false)],
        cash: 50_000,
        customer: null,
        wholesale: false,
      },
    },
    {
      id: "demo-sale-w4",
      at: manilaMidnight - 4 * day + 14 * hour,
      action: {
        type: "sale",
        lines: [line(rice[2], "Kilo", 4, false)],
        cash: 30_000,
        customer: null,
        wholesale: false,
      },
    },
    {
      id: "demo-sale-w5",
      at: manilaMidnight - 3 * day + 9 * hour,
      action: {
        type: "sale",
        lines: [line(rice[4], "Gantang", 3, false)],
        cash: 39_150,
        customer: null,
        wholesale: false,
      },
    },
    {
      id: "demo-sale-w6",
      at: manilaMidnight - 3 * day + 16 * hour,
      action: {
        type: "sale",
        lines: [line(rice[1], "Kilo", 2, false)],
        cash: 11_000,
        customer: null,
        wholesale: false,
        method: "Maya",
      },
    },
    {
      id: "demo-sale-1",
      at: manilaMidnight - 2 * day + 8 * hour,
      action: {
        type: "sale",
        lines: [line(rice[4], "Sack", 2, true)],
        cash: 300_000,
        customer: null,
        wholesale: true,
      },
    },
    {
      id: "demo-sale-2",
      at: manilaMidnight - 2 * day + 11 * hour,
      action: {
        type: "sale",
        lines: [line(rice[3], "Kilo", 30, true)],
        cash: 0,
        customer: "Mang Tony",
        wholesale: true,
      },
    },
    {
      id: "demo-sale-3",
      at: manilaMidnight - day + 8 * hour,
      action: {
        type: "sale",
        lines: [line(rice[0], "Gantang", 1, false)],
        cash: 20_000,
        customer: null,
        wholesale: false,
      },
    },
    {
      id: "demo-payment-1",
      at: manilaMidnight - day + 13 * hour,
      action: { type: "pay", customer: "Mang Tony", amount: 45_000 },
    },
    {
      id: "demo-expense-1",
      at: manilaMidnight - day + 15 * hour,
      action: {
        type: "expense",
        category: "Labor",
        amount: 30_000,
        note: "Kargador",
      },
    },
    {
      id: "demo-expense-2",
      at: manilaMidnight - 2 * day + 9 * hour,
      action: {
        type: "expense",
        category: "Delivery",
        amount: 25_000,
        note: "Tricycle hauling",
      },
    },
    // The entries run by time, so each closing comes after its day's sales.
    {
      id: "demo-closing-1",
      at: manilaMidnight - 2 * day + 18 * hour,
      action: {
        type: "close",
        day: manilaDay(manilaMidnight - 2 * day),
        opening: 200_000,
        counted: 445_000 + historyCash(2),
      },
    },
    {
      id: "demo-closing-2",
      at: manilaMidnight - day + 18 * hour,
      action: {
        type: "close",
        day: manilaDay(manilaMidnight - day),
        opening: 200_000,
        counted: 226_500 + historyCash(1),
        note: "Short ₱20, still checking",
      },
    },
    {
      id: "demo-sale-4",
      at: Math.min(now, manilaMidnight + 8 * hour),
      action: {
        type: "sale",
        lines: [line(rice[0], "Kilo", 2, false)],
        cash: 20_000,
        customer: null,
        wholesale: false,
      },
    },
    {
      id: "demo-sale-5",
      at: Math.min(now, manilaMidnight + 9 * hour),
      action: {
        type: "sale",
        lines: [line(rice[1], "Kilo", 1, false)],
        cash: 10_000,
        customer: null,
        wholesale: false,
      },
    },
    {
      id: "demo-sale-6",
      at: Math.min(now, manilaMidnight + 10 * hour),
      action: {
        type: "sale",
        lines: [line(rice[2], "Kilo", 8, false)],
        cash: 0,
        customer: "Ate Liza",
        wholesale: false,
      },
    },
  ];
  entries.sort((a, b) => a.at - b.at);
  return entries.reduce(
    (state, { action, id, at }) => apply(state, action, { id, at }),
    opening,
  );
}
