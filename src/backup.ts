import {
  gramsFor,
  lineTotal,
  methods,
  type State,
  type StockMovement,
} from "./ledger";

export type Backup = {
  state: State;
  savedAt: string;
  revision: number;
  sameDevice: string | null;
};

function validMovementWeight({ type, grams }: StockMovement): boolean {
  if (!Number.isSafeInteger(grams)) return false;
  switch (type) {
    case "opening":
      return grams >= 0;
    case "delivery":
    case "void":
      return grams > 0;
    case "sale":
    case "removal":
      return grams < 0;
    default:
      return false;
  }
}

// A restored record crosses a trust boundary. Reject damaged copies before touching IndexedDB.
export function checkBackup(value: unknown): Backup {
  const b = value as Backup;
  const bad = () => {
    throw new Error("This backup is incomplete. No records were changed.");
  };
  const text = (s: string) =>
    typeof s === "string" && s.trim().length > 0 && s.length <= 150;
  const amount = (n: number) => Number.isSafeInteger(n) && n >= 0;
  const date = (n: number) =>
    amount(n) && Number.isFinite(new Date(n).valueOf());
  const unique = (items: { id: string }[]) =>
    Array.isArray(items) &&
    items.every((item) => item && text(item.id)) &&
    new Set(items.map((x) => x.id)).size === items.length;
  if (
    !b?.state ||
    !Number.isFinite(Date.parse(b.savedAt)) ||
    !amount(b.revision) ||
    b.revision < 1 ||
    !(
      b.sameDevice === null ||
      (typeof b.sameDevice === "string" &&
        /^[0-9a-f-]{36}$/i.test(b.sameDevice))
    )
  )
    bad();
  const { customers, rice, sales, payments, movements } = b.state;
  const optional = (value: string | undefined, max: number) =>
    value === undefined ||
    (typeof value === "string" &&
      value.trim().length > 0 &&
      value.length <= max);
  const method = (value: unknown) =>
    value === undefined || methods.includes(value as (typeof methods)[number]);
  if (
    !unique(rice) ||
    !rice.length ||
    !unique(sales) ||
    !unique(payments) ||
    !unique(movements) ||
    !Array.isArray(customers) ||
    !customers.every(text) ||
    new Set(customers).size !== customers.length
  )
    bad();
  const due = new Map(customers.map((c) => [c, 0]));
  const stock = new Map(rice.map((r) => [r.id, 0]));
  for (const m of movements) {
    if (
      !date(m.at) ||
      !stock.has(m.riceId) ||
      !validMovementWeight(m) ||
      (m.riceName !== undefined && !text(m.riceName)) ||
      (m.type === "removal" && (!m.reason || !text(m.reason))) ||
      !optional(m.supplier, 60) ||
      (m.cost !== undefined && (!amount(m.cost) || m.type !== "delivery")) ||
      (m.fromDrawer !== undefined && (m.fromDrawer !== true || !m.cost))
    )
      bad();
    stock.set(m.riceId, stock.get(m.riceId)! + m.grams);
  }
  for (const r of rice)
    if (
      !text(r.name) ||
      (r.legacyMovementName !== undefined && !text(r.legacyMovementName)) ||
      (r.archived !== undefined && typeof r.archived !== "boolean") ||
      (r.archived && r.stock !== 0) ||
      !Number.isSafeInteger(r.stock) ||
      r.stock !== stock.get(r.id) ||
      !amount(r.low) ||
      (r.cost !== undefined && !(amount(r.cost) && r.cost > 0)) ||
      (r.sackPrice !== undefined &&
        !(amount(r.sackPrice) && r.sackPrice > 0)) ||
      ![r.retail, r.wholesale, r.sack].every((n) => amount(n) && n > 0)
    )
      bad();
  for (const s of sales) {
    if (
      !date(s.at) ||
      typeof s.voided !== "boolean" ||
      typeof s.wholesale !== "boolean" ||
      !amount(s.total) ||
      !s.total ||
      !amount(s.cash) ||
      !Array.isArray(s.lines) ||
      !s.lines.length ||
      (s.voided && !date(s.voidedAt!)) ||
      (s.paymentCountAtSale !== undefined && !amount(s.paymentCountAtSale)) ||
      !method(s.method) ||
      !optional(s.reference, 40) ||
      (s.discount !== undefined && !amount(s.discount)) ||
      (s.senior !== undefined && (s.senior !== true || !s.discount)) ||
      !optional(s.seniorId, 40)
    )
      bad();
    let total = 0;
    for (const l of s.lines) {
      if (
        !l ||
        !stock.has(l.riceId) ||
        !text(l.name) ||
        !["Kilo", "Sack", "Gantang", "Peso"].includes(l.unit) ||
        !Number.isFinite(l.qty) ||
        l.qty <= 0 ||
        ![l.total, l.grams, l.price].every((n) => amount(n) && n > 0) ||
        (l.cost !== undefined && !(amount(l.cost) && l.cost > 0)) ||
        (l.sackPrice !== undefined &&
          !(amount(l.sackPrice) && l.sackPrice > 0 && l.unit === "Sack"))
      )
        bad();
      if (
        lineTotal(l) !== l.total ||
        (l.unit === "Peso" && gramsFor(l.total, l.price) !== l.grams)
      )
        bad();
      total += l.total;
    }
    if (total - (s.discount ?? 0) !== s.total) bad();
    if (s.customer === null) {
      if (s.cash < s.total) bad();
    } else {
      if (!due.has(s.customer) || s.cash >= s.total) bad();
      if (s.method && !s.cash) bad();
      if (!s.voided)
        due.set(s.customer, due.get(s.customer)! + s.total - s.cash);
    }
  }
  const paid = new Map(payments.map((p) => [p.id, p]));
  const reversed = new Set<string>();
  for (const p of payments) {
    if (!date(p.at) || !due.has(p.customer) || !method(p.method)) bad();
    if (p.reverses === undefined) {
      if (!amount(p.amount) || !p.amount) bad();
    } else {
      const original = paid.get(p.reverses);
      if (
        !original ||
        original.reverses !== undefined ||
        reversed.has(p.reverses) ||
        original.customer !== p.customer ||
        original.amount !== -p.amount
      )
        bad();
      reversed.add(p.reverses);
    }
    due.set(p.customer, due.get(p.customer)! - p.amount);
  }
  if (!Array.from(due.values()).every(Number.isSafeInteger)) bad();
  const { expenses, closings, profiles, shop, notices } = b.state;
  if (notices !== undefined) {
    if (!unique(notices)) bad();
    for (const n of notices)
      if (
        !date(n.at) ||
        !text(n.text) ||
        !n.slots ||
        !Object.values(n.slots).every((s) => typeof s === "string")
      )
        bad();
  }
  if (expenses !== undefined) {
    if (!unique(expenses)) bad();
    for (const e of expenses)
      if (
        !date(e.at) ||
        !text(e.category) ||
        !optional(e.note, 120) ||
        !amount(e.amount) ||
        !e.amount ||
        (e.voidedAt !== undefined && !date(e.voidedAt))
      )
        bad();
  }
  if (closings !== undefined) {
    if (!unique(closings)) bad();
    for (const c of closings)
      if (
        !date(c.at) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(c.day) ||
        !amount(c.opening) ||
        !amount(c.counted) ||
        !Number.isSafeInteger(c.expected) ||
        !optional(c.note, 150) ||
        (c.voidedAt !== undefined && !date(c.voidedAt))
      )
        bad();
  }
  if (profiles !== undefined) {
    if (
      !Array.isArray(profiles) ||
      new Set(profiles.map((p) => p?.name)).size !== profiles.length
    )
      bad();
    for (const p of profiles)
      if (
        !p ||
        !due.has(p.name) ||
        !optional(p.phone, 20) ||
        (p.limit !== undefined && !(amount(p.limit) && p.limit > 0)) ||
        (p.terms !== undefined && !(amount(p.terms) && p.terms > 0)) ||
        (p.archived !== undefined && p.archived !== true)
      )
        bad();
  }
  if (
    shop !== undefined &&
    (!shop ||
      !text(shop.name) ||
      !optional(shop.address, 120) ||
      !optional(shop.phone, 20) ||
      !optional(shop.footer, 120) ||
      (shop.pin !== undefined && !/^[0-9a-f]{64}$/.test(shop.pin)))
  )
    bad();
  return b;
}
