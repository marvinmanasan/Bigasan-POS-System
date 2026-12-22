import {
  activeCustomers,
  apply,
  findCustomer,
  line,
  seed,
  type Action,
  type Method,
  type Rice,
  type State,
  type Unit,
} from "./ledger";

/** True while this device shows the fictional records, not a real shop. */
export const hasSamples = (state: State) =>
  state.sales.some((sale) => sale.id.startsWith("demo-"));

const turns = new Map<string, number>();
/** Counts taps for one form, so each tap can show the next example. */
export function turn(form: string) {
  const n = turns.get(form) ?? 0;
  turns.set(form, n + 1);
  return n;
}

type Item = { riceId: string; unit: Unit; qty: number };
type Example = {
  name: string;
  items: Item[];
  pay: Method | "Credit";
  wholesale?: boolean;
  reference?: string;
  customer?: string;
  down?: string;
  seniorId?: string;
};
export type SampleSale = Example & {
  /** Cash handed over, in pesos. Empty for other payments. */
  cash: string;
};

const examples: Example[] = [
  {
    name: "Cash sale with change",
    items: [{ riceId: "dinorado", unit: "Gantang", qty: 2 }],
    pay: "Cash",
  },
  {
    name: "Two kinds of rice in one sale",
    items: [
      { riceId: "jasmine", unit: "Kilo", qty: 5 },
      { riceId: "regular", unit: "Kilo", qty: 3 },
    ],
    pay: "Cash",
  },
  {
    name: "GCash payment",
    items: [{ riceId: "jasmine", unit: "Kilo", qty: 5 }],
    pay: "GCash",
    reference: "1012 345 678901",
  },
  {
    name: "Credit with a down payment",
    items: [{ riceId: "dinorado", unit: "Kilo", qty: 10 }],
    pay: "Credit",
    customer: "Aling Nena",
    down: "100",
  },
  {
    name: "Rice worth ₱50",
    items: [{ riceId: "regular", unit: "Peso", qty: 50 }],
    pay: "Cash",
  },
  {
    name: "Wholesale by the sack",
    items: [{ riceId: "premium", unit: "Sack", qty: 1 }],
    pay: "Cash",
    wholesale: true,
  },
  {
    name: "Senior discount",
    items: [{ riceId: "regular", unit: "Kilo", qty: 10 }],
    pay: "Cash",
    seniorId: "SC-0001",
  },
];
export const exampleCount = examples.length;

/** The bill a customer would hand over, or the exact amount for big sales. */
function handedOver(total: number) {
  const bill = [100, 200, 500, 1000].find((pesos) => pesos * 100 >= total);
  return bill ? String(bill) : (total / 100).toFixed(2);
}

/** Uses other rice when the usual one is gone or too low. */
function fit(example: Example, rice: Rice[]) {
  const items: Item[] = [];
  let total = 0;
  for (const item of example.items) {
    const free = rice.filter((r) => !items.some((i) => i.riceId === r.id));
    const usual = free.filter((r) => r.id === item.riceId);
    const picked = [...usual, ...free].find((r) => {
      return line(r, item.unit, item.qty, !!example.wholesale).grams <= r.stock;
    });
    if (!picked) return null;
    items.push({ ...item, riceId: picked.id });
    total += line(picked, item.unit, item.qty, !!example.wholesale).total;
  }
  return { items, total };
}

/** An example sale the shop can still make. Null when the rice is used up. */
export function sampleSale(state: State, n: number): SampleSale | null {
  const rice = state.rice.filter((r) => !r.archived);
  for (let i = 0; i < examples.length; i++) {
    const example = examples[(n + i) % examples.length];
    const fitted = fit(example, rice);
    if (!fitted) continue;
    const customers = activeCustomers(state);
    const customer =
      example.customer &&
      (customers.includes(example.customer) ? example.customer : customers[0]);
    if (example.pay === "Credit" && !customer) continue;
    return {
      ...example,
      items: fitted.items,
      customer,
      cash: example.pay === "Cash" ? handedOver(fitted.total) : "",
    };
  }
  return null;
}

/** The first name nobody uses yet, so saving never meets a duplicate. */
function unused(names: string[], taken: (name: string) => boolean) {
  const free = names.find((name) => !taken(name));
  if (free) return free;
  let n = 2;
  while (taken(`${names[0]} ${n}`)) n++;
  return `${names[0]} ${n}`;
}

export const sampleCustomer = (state: State) =>
  unused(
    ["Kuya Ben", "Ate Rosa", "Mang Jun", "Aling Cora"],
    (name) => !!findCustomer(state, name),
  );

export const sampleRice = (state: State) =>
  unused(["Malagkit", "Brown Rice", "Black Rice", "Red Rice"], (name) =>
    state.rice.some((r) => r.name.toLowerCase() === name.toLowerCase()),
  );

export const sampleExpenses = [
  { category: "Delivery", amount: "150", note: "Tricycle" },
  { category: "Labor", amount: "300", note: "Kargador" },
  { category: "Utilities", amount: "850", note: "Meralco" },
];

export const sampleShop = {
  name: "Bigasan ni Aling Rosa",
  address: "Sample St., Barangay Dos",
  phone: "0900 000 0009",
  footer: "Salamat po, suki!",
};
export const samplePin = "2468";

/**
 * Fictional records for looking at Reports. On top of the usual samples, today
 * gets every payment type, both discounts and an expense, so no chart is empty.
 * They are only shown, never saved.
 */
export function sampleReports(now = Date.now()): State {
  const start = seed(now);
  const [dinorado, , jasmine, regular] = start.rice;
  const sale = { type: "sale", customer: null, wholesale: false } as const;
  const today: Action[] = [
    {
      ...sale,
      lines: [line(dinorado, "Kilo", 5, false)],
      cash: 30_000,
      method: "GCash",
    },
    {
      ...sale,
      lines: [line(jasmine, "Kilo", 3, false)],
      cash: 19_500,
      method: "Maya",
    },
    {
      ...sale,
      lines: [line(regular, "Kilo", 10, false)],
      cash: 50_000,
      discount: 2_400,
      senior: true,
      seniorId: "SC-0001",
    },
    {
      ...sale,
      lines: [line(dinorado, "Kilo", 10, false)],
      cash: 58_000,
      discount: 2_000,
    },
    { type: "pay", customer: "Mang Tony", amount: 20_000 },
    { type: "expense", category: "Delivery", amount: 15_000, note: "Tricycle" },
  ];
  return today.reduce(
    (state, action, i) =>
      apply(state, action, { id: `demo-report-${i}`, at: now }),
    start,
  );
}
