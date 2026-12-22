import { CircleAlert } from "lucide-react";
import { kg, money } from "./format";
import { t, tr } from "./i18n";
import type { State } from "./ledger";

/** What the owner should check after two devices worked apart. */
export default function Notices({
  state,
  customers,
  stock,
  credit,
  done,
}: {
  state: State;
  customers: { name: string; due: number }[];
  stock: (riceId: string) => void;
  credit: (customer: string) => void;
  done: (id: string) => void;
}) {
  const short = state.rice.filter((r) => r.stock < 0);
  const overpaid = customers.filter((c) => c.due < 0);
  const notices = state.notices ?? [];
  if (!short.length && !overpaid.length && !notices.length) return null;
  return (
    <section className="panel notices">
      <h2>
        <CircleAlert size={19} aria-hidden="true" /> {t("Please check")}
      </h2>
      <ul>
        {short.map((r) => (
          <li key={r.id}>
            <span>
              {tr(
                "{name} is {weight} below zero. More was sold than the app had. Count the rice, then add stock.",
                { name: r.name, weight: kg(-r.stock) },
              )}
            </span>
            <button className="btn secondary" onClick={() => stock(r.id)}>
              {t("Add Stock")}
            </button>
          </li>
        ))}
        {overpaid.map((c) => (
          <li key={c.name}>
            <span>
              {tr(
                "{name} paid {amount} more than the balance. Give it back, or cancel the extra payment.",
                { name: c.name, amount: money(-c.due) },
              )}
            </span>
            <button className="btn secondary" onClick={() => credit(c.name)}>
              {t("Open")}
            </button>
          </li>
        ))}
        {notices.map((n) => (
          <li key={n.id}>
            <span>{tr(n.text, n.slots)}</span>
            <button className="btn secondary" onClick={() => done(n.id)}>
              {t("Checked")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
