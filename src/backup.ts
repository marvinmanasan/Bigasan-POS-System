import type { State, StockMovement } from "./ledger";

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
      (m.type === "removal" && (!m.reason || !text(m.reason)))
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
      !amount(r.stock) ||
      r.stock !== stock.get(r.id) ||
      !amount(r.low) ||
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
      (s.paymentCountAtSale !== undefined && !amount(s.paymentCountAtSale))
    )
      bad();
    let total = 0;
    for (const l of s.lines) {
      if (
        !l ||
        !stock.has(l.riceId) ||
        !text(l.name) ||
        !["Kilo", "Sack", "Gantang"].includes(l.unit) ||
        !Number.isFinite(l.qty) ||
        l.qty <= 0 ||
        ![l.total, l.grams, l.price].every((n) => amount(n) && n > 0)
      )
        bad();
      if (
        (BigInt(l.grams) * BigInt(l.price) + 500n) / 1000n !==
        BigInt(l.total)
      )
        bad();
      total += l.total;
    }
    if (total !== s.total) bad();
    if (s.customer === null) {
      if (s.cash < s.total) bad();
    } else {
      if (!due.has(s.customer) || s.cash !== 0) bad();
      if (!s.voided) due.set(s.customer, due.get(s.customer)! + s.total);
    }
  }
  for (const p of payments) {
    if (!date(p.at) || !due.has(p.customer) || !amount(p.amount) || !p.amount)
      bad();
    due.set(p.customer, due.get(p.customer)! - p.amount);
  }
  if (!Array.from(due.values()).every(amount)) bad();
  return b;
}
