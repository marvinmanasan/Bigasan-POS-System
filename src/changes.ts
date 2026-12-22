import type { DemoSnapshot } from "./store";
export type Checkpoint = {
  revision: number;
  sales: number;
  payments: number;
  movements: number;
  customers: number;
};
export function checkpoint({ revision, state }: DemoSnapshot): Checkpoint {
  return {
    revision,
    sales: state.sales.length,
    payments: state.payments.length,
    movements: state.movements.length,
    customers: state.customers.length,
  };
}
export function changesSince(snapshot: DemoSnapshot, base: Checkpoint) {
  const { state, replacedAt = 1 } = snapshot;
  if (base.revision < replacedAt || base.revision >= snapshot.revision)
    return null;
  for (const key of ["sales", "payments", "customers", "movements"] as const) {
    if (
      !Number.isSafeInteger(base[key]) ||
      base[key] < 0 ||
      base[key] > state[key].length
    )
      return null;
  }
  const movements = state.movements.slice(
    0,
    state.movements.length - base.movements,
  );
  const voids = new Set(
    movements.filter((m) => m.type === "void").map((m) => m.saleId),
  );
  const reversals = voids.size
    ? Object.fromEntries(
        state.sales.filter((s) => voids.has(s.id)).map((s) => [s.id, s]),
      )
    : {};
  return {
    rice: state.rice,
    sales: state.sales.slice(0, state.sales.length - base.sales),
    payments: state.payments.slice(0, state.payments.length - base.payments),
    customers: state.customers.slice(base.customers),
    movements,
    reversals,
    // Small records that are replaced whole on every save.
    extras: Object.fromEntries(
      (["expenses", "closings", "profiles", "shop", "notices"] as const)
        .filter((key) => state[key] !== undefined)
        .map((key) => [key, state[key]]),
    ),
  };
}
