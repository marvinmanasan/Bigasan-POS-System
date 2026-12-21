import { createId } from "./id";
export type Rice = {
  archived?: boolean;
  id: string;
  name: string;
  legacyMovementName?: string;
  retail: number;
  wholesale: number;
  sack: number;
  low: number;
  stock: number;
};

export type Unit = "Kilo" | "Gantang" | "Sack";

export type Line = {
  riceId: string;
  name: string;
  unit: Unit;
  qty: number;
  grams: number;
  price: number;
  total: number;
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
};

export type Payment = {
  id: string;
  at: number;
  customer: string;
  amount: number;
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
};

export type State = {
  rice: Rice[];
  sales: Sale[];
  payments: Payment[];
  customers: string[];
  movements: StockMovement[];
};

export type Action =
  | {
      type: "sale";
      lines: Line[];
      cash: number;
      customer: string | null;
      newCustomer?: boolean;
      wholesale: boolean;
    }
  | { type: "pay"; customer: string; amount: number }
  | { type: "deliver"; riceId: string; grams: number }
  | {
      type: "addRice";
      rice: Omit<Rice, "id" | "archived" | "legacyMovementName">;
    }
  | { type: "removeStock"; riceId: string; grams: number; reason: string }
  | { type: "archive" | "restoreRice"; riceId: string }
  | { type: "edit"; rice: Rice }
  | { type: "void"; id: string };

const validInteger = (value: number, min = 1) =>
  Number.isSafeInteger(value) && value >= min;

function riceById(state: State, id: string, allowArchived = false): Rice {
  const rice = state.rice.find((item) => item.id === id);
  if (!rice) throw new Error("Choose a rice variety.");
  if (rice.archived && !allowArchived)
    throw new Error("Restore this rice variety before using it.");
  return rice;
}

export function line(
  rice: Rice,
  unit: Unit,
  qty: number,
  wholesale: boolean,
): Line {
  const unitGrams = { Kilo: 1_000, Gantang: 2_250, Sack: rice.sack }[unit];
  if (!Number.isFinite(qty) || qty <= 0)
    throw new Error("Enter a quantity above zero.");
  if (!validInteger(unitGrams))
    throw new Error("Choose a valid rice measurement.");
  const weight = unitGrams * qty;
  const grams = Math.round(weight);
  if (!validInteger(grams) || Math.abs(weight - grams) > 1e-7) {
    throw new Error(
      "Enter a quantity that can be measured to the nearest whole gram.",
    );
  }
  const price = wholesale ? rice.wholesale : rice.retail;
  if (!validInteger(price))
    throw new Error("Set a valid rice price before selling.");
  const total = Number((BigInt(grams) * BigInt(price) + 500n) / 1_000n);
  if (!validInteger(total))
    throw new Error("Enter a quantity with a valid sale total.");
  return { riceId: rice.id, name: rice.name, unit, qty, grams, price, total };
}

export function balance(state: State, customer: string): number {
  const sales = state.sales
    .filter((sale) => sale.customer === customer && !sale.voided)
    .reduce((sum, sale) => sum + sale.total, 0);
  const paid = state.payments
    .filter((payment) => payment.customer === customer)
    .reduce((sum, payment) => sum + payment.amount, 0);
  return sales - paid;
}

export function findCustomer(state: State, input: string) {
  const normalized = input.trim().replace(/\s+/g, " ").toLowerCase();
  return state.customers.find(
    (customer) => customer.toLowerCase() === normalized,
  );
}

function recordSale(
  state: State,
  action: Extract<Action, { type: "sale" }>,
  id: string,
  at: number,
): State {
  if (action.lines.length === 0)
    throw new Error("Add rice to this sale first.");

  const sold = new Map<string, number>();
  const lines = action.lines.map((item) => {
    const rice = riceById(state, item.riceId);
    const current = line(rice, item.unit, item.qty, action.wholesale);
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
    if (grams > rice.stock)
      throw new Error(`There is not enough ${rice.name} in stock.`);
    sold.set(rice.id, grams);
    return current;
  });

  const total = lines.reduce((sum, item) => sum + item.total, 0);
  if (!validInteger(total)) throw new Error("The sale total is too large.");
  const name = action.customer?.trim().replace(/\s+/g, " ");
  if (action.customer !== null && (!name || name.length > 60)) {
    throw new Error("Enter a customer name between 1 and 60 characters.");
  }
  const existing = name ? findCustomer(state, name) : undefined;
  if (action.newCustomer && existing) {
    throw new Error(
      "This name already exists. Choose the existing customer or use a distinct name.",
    );
  }
  const customer = existing ?? name ?? null;
  if (customer === null && !validInteger(action.cash, total)) {
    throw new Error("Cash received must cover the sale total.");
  }
  if (customer && !validInteger(balance(state, customer) + total)) {
    throw new Error("The customer balance is too large.");
  }

  const sale: Sale = {
    id,
    at,
    lines,
    total,
    cash: customer ? 0 : action.cash,
    customer,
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
        ? { ...rice, stock: rice.stock - (sold.get(rice.id) ?? 0) }
        : rice,
    ),
    customers:
      customer && !existing ? [...state.customers, customer] : state.customers,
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
    const receivedPayment =
      sale.paymentCountAtSale === undefined
        ? payments.some((p) => p.at >= sale.at)
        : payments.length > sale.paymentCountAtSale;
    if (receivedPayment || balance(state, sale.customer) < sale.total)
      throw new Error(
        "This customer has paid since this sale. Leave the receipt unchanged.",
      );
  }

  const returned = new Map<string, number>();
  for (const item of sale.lines) {
    const rice = riceById(state, item.riceId, true);
    if (!validInteger(rice.stock, 0) || !validInteger(item.grams)) {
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
      if (!validInteger(stock))
        throw new Error("Cancelling would make the stock too large.");
      return { ...rice, stock, ...(rice.archived ? { archived: false } : {}) };
    }),
    movements: [...movements, ...state.movements],
  };
}

export function apply(
  state: State,
  action: Action,
  { id = createId(), at = Date.now() }: { id?: string; at?: number } = {},
): State {
  switch (action.type) {
    case "sale":
      return recordSale(state, action, id, at);
    case "pay": {
      const owed = balance(state, action.customer);
      if (!validInteger(action.amount) || action.amount > owed) {
        throw new Error(
          "Enter a payment above zero and no more than the balance.",
        );
      }
      const payment = {
        id,
        at,
        customer: action.customer,
        amount: action.amount,
      };
      return { ...state, payments: [payment, ...state.payments] };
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
      const rice = riceById(state, action.riceId);
      const removing = action.type === "removeStock";
      const reason = removing ? action.reason.trim() : "";
      if (removing && (!reason || reason.length > 150))
        throw new Error("Enter a reason for removing stock.");
      const grams = removing ? -action.grams : action.grams;
      const stock = rice.stock + grams;
      if (!validInteger(action.grams) || !validInteger(stock, 0))
        throw new Error("Check the quantity and available stock.");
      return {
        ...state,
        rice: state.rice.map((item) =>
          item.id === rice.id ? { ...item, stock } : item,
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
          },
          ...state.movements,
        ],
      };
    }
    case "addRice":
    case "edit": {
      const original =
        action.type === "edit" ? riceById(state, action.rice.id) : null;
      const { retail, wholesale, sack, low } = action.rice;
      const name = action.rice.name.trim().replace(/\s+/g, " ");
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
        const rice = { id, name, retail, wholesale, sack, low, stock };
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
      const rice = { ...original, name, retail, wholesale, sack, low };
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
  }
}

const hour = 3_600_000;
const day = 24 * hour;

export function seed(now = Date.now()): State {
  const manilaOffset = 8 * hour;
  const manilaMidnight =
    Math.floor((now + manilaOffset) / day) * day - manilaOffset;
  const openingAt = manilaMidnight - 3 * day + 7 * hour;
  const rice: Rice[] = [
    {
      id: "dinorado",
      name: "Dinorado",
      retail: 6_000,
      wholesale: 5_600,
      sack: 50_000,
      low: 20_000,
      stock: 104_250,
    },
    {
      id: "sinandomeng",
      name: "Sinandomeng",
      retail: 5_500,
      wholesale: 5_100,
      sack: 50_000,
      low: 15_000,
      stock: 13_000,
    },
    {
      id: "jasmine",
      name: "Jasmine",
      retail: 6_500,
      wholesale: 6_100,
      sack: 25_000,
      low: 25_000,
      stock: 258_000,
    },
    {
      id: "regular",
      name: "Regular Milled",
      retail: 4_800,
      wholesale: 4_500,
      sack: 50_000,
      low: 20_000,
      stock: 110_000,
    },
    {
      id: "premium",
      name: "Premium Quality",
      retail: 5_800,
      wholesale: 5_400,
      sack: 25_000,
      low: 20_000,
      stock: 125_000,
    },
  ];
  const opening: State = {
    rice,
    sales: [],
    payments: [],
    customers: ["Aling Nena", "Mang Tony", "Ate Liza"],
    movements: rice.map((item) => ({
      id: `opening:${item.id}`,
      at: openingAt,
      riceId: item.id,
      riceName: item.name,
      grams: item.stock,
      type: "opening",
    })),
  };
  const entries: { id: string; at: number; action: Action }[] = [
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
  return entries.reduce(
    (state, { action, id, at }) => apply(state, action, { id, at }),
    opening,
  );
}
