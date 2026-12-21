import type { State } from "./ledger";
import { day } from "./format";
export function summarize(state: State, today: string) {
  const due = new Map(state.customers.map((name) => [name, 0]));
  const receipts = state.sales.filter((s) => day(s.at) === today);
  let cash = 0;
  for (const s of state.sales)
    if (!s.voided && s.customer)
      due.set(s.customer, due.get(s.customer)! + s.total);
  for (const p of state.payments) {
    due.set(p.customer, due.get(p.customer)! - p.amount);
    if (day(p.at) === today) cash += p.amount;
  }
  const sales = receipts.filter((s) => !s.voided);
  for (const s of sales) if (!s.customer) cash += s.total;
  const customers = Array.from(due, ([name, due]) => ({ name, due })).sort(
    (a, b) => b.due - a.due,
  );
  return { customers, cash, sales, receipts };
}
export const pageSize = 30;
