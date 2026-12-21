export const pageSize = 30;
import { drawer, type State } from "./ledger";
import { day } from "./format";
export function summarize(state: State, today: string) {
  const due = new Map(state.customers.map((name) => [name, 0]));
  const receipts = state.sales.filter((s) => day(s.at) === today);
  for (const s of state.sales)
    if (!s.voided && s.customer)
      due.set(s.customer, due.get(s.customer)! + s.total - s.cash);
  for (const p of state.payments)
    due.set(p.customer, due.get(p.customer)! - p.amount);
  const sales = receipts.filter((s) => !s.voided);
  const { cash, wallet, expenses } = drawer(state, today);
  const customers = Array.from(due, ([name, due]) => ({ name, due })).sort(
    (a, b) => b.due - a.due,
  );
  return { customers, cash, wallet, expenses, sales, receipts };
}
