import { day, kg, money } from "./format";
import {
  apply,
  type Action,
  type Notice,
  type Sale,
  type State,
} from "./ledger";

/** One change by one device. Every device replays them in the same order. */
export type Change = { id: string; at: number; action: Action };

/** Both devices did the same thing, so the result is already right. */
const same = new Set([
  "This entry was already cancelled.",
  "This sale is unavailable or already cancelled.",
  "This variety already has that status.",
]);

function notice(
  state: State,
  { id, at }: Change,
  text: string,
  slots: Record<string, string> = {},
): State {
  const entry: Notice = { id: `notice:${id}`, at, text, slots };
  return { ...state, notices: [entry, ...(state.notices ?? [])] };
}

/** Moves a record that arrived late down to its place, newest first. */
function byTime<T extends { at: number }>(list: T[], added: number): T[] {
  if (!added || !list[added] || list[added].at <= list[0].at) return list;
  const fresh = list.slice(0, added);
  const rest = list.slice(added);
  const place = rest.findIndex((item) => item.at <= fresh[0].at);
  const at = place < 0 ? rest.length : place;
  return [...rest.slice(0, at), ...fresh, ...rest.slice(at)];
}

/** Money that reached the drawer on a day that was counted after it. */
function countedBefore(state: State, { at, action }: Change) {
  if (!["sale", "pay", "expense"].includes(action.type)) return false;
  return (state.closings ?? []).some(
    (c) => !c.voidedAt && c.day === day(at) && c.at > at,
  );
}

/** Free name for a variety that both devices added. */
function freeName(state: State, name: string) {
  const taken = new Set(state.rice.map((r) => r.name.toLowerCase()));
  for (let n = 2; ; n += 1) {
    const next = `${name.trim().slice(0, 54)} (${n})`;
    if (!taken.has(next.toLowerCase())) return next;
  }
}

function skipped(state: State, change: Change): State {
  const { action } = change;
  switch (action.type) {
    case "sale":
      return notice(
        state,
        change,
        "A sale of {amount} was not added, because its rice is no longer in the records.",
        {
          amount: money(
            action.lines.reduce((sum, l) => sum + l.total, 0) -
              (action.discount ?? 0),
          ),
        },
      );
    case "pay":
      return notice(
        state,
        change,
        "A payment of {amount} from {name} was not added, because the customer is no longer in the records.",
        { amount: money(action.amount), name: action.customer },
      );
    case "deliver":
    case "removeStock":
      return notice(
        state,
        change,
        "A stock change of {weight} was not added, because its rice is no longer in the records.",
        { weight: kg(action.grams) },
      );
    case "void": {
      const sale = state.sales.find((s) => s.id === action.id) as Sale;
      return notice(
        state,
        change,
        "A sale of {amount} to {name} was not cancelled, because the customer already paid.",
        { amount: money(sale.total), name: sale.customer ?? "" },
      );
    }
    case "removeCustomer":
      return notice(
        state,
        change,
        "{name} was not removed, because there is a new balance.",
        { name: action.name },
      );
    case "archive":
      return notice(
        state,
        change,
        "{name} was not archived, because its stock changed.",
        {
          name: state.rice.find((r) => r.id === action.riceId)?.name ?? "",
        },
      );
    case "edit":
      return notice(
        state,
        change,
        "The new details of {name} were not saved. Check its name and prices.",
        { name: action.rice.name },
      );
    default:
      return notice(
        state,
        change,
        "One change from another device was not saved. Check your latest entries.",
      );
  }
}

/**
 * Adds a change made on any device of the shop. It never throws: what already
 * happened at the counter is recorded, and the owner gets a notice when a
 * change no longer fits. The result depends only on the order of the changes,
 * so every device ends with the same records.
 */
export function merge(state: State, change: Change): State {
  const { id, at, action } = change;
  let next: State;
  try {
    next = apply(state, action, { id, at });
  } catch (error) {
    if (same.has((error as Error).message)) return state;
    try {
      if (action.type === "addRice") {
        const name = freeName(state, action.rice.name);
        next = notice(
          apply(state, { ...action, rice: { ...action.rice, name } }, change),
          change,
          "Both devices added {name}. The second one is now {other}.",
          { name: action.rice.name.trim(), other: name },
        );
      } else if (action.type === "profile" && action.isNew) {
        // Both devices added the customer, so the later details win.
        next = apply(state, { ...action, isNew: false }, { id, at });
      } else next = apply(state, action, { id, at, done: true });
    } catch {
      return skipped(state, change);
    }
  }
  if (next.sales.length > state.sales.length)
    next = { ...next, sales: byTime(next.sales, 1) };
  const moved = next.movements.length - state.movements.length;
  if (moved) next = { ...next, movements: byTime(next.movements, moved) };
  return countedBefore(state, change)
    ? notice(
        next,
        change,
        "Something from {day} arrived after that day was closed. Check the closing in Reports.",
        { day: day(at) },
      )
    : next;
}

/** Fills in what the person saw, so a later replay keeps it. */
export function remember(state: State, action: Action): Action {
  if (action.type === "close" && action.expected === undefined) {
    const { closings } = apply(state, action);
    return { ...action, expected: closings![0].expected };
  }
  if (action.type === "edit" && !action.was) {
    const was = state.rice.find((r) => r.id === action.rice.id);
    return was ? { ...action, was } : action;
  }
  return action;
}
