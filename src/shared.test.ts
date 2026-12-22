import "fake-indexeddb/auto";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { openDatabase, type User } from "../e2e/database";
import { checkBackup } from "./backup";
import { createId } from "./id";
import { apply, balance, line, seed, type Action, type State } from "./ledger";
import { merge, type Change } from "./merge";
import type { ShopCloud, ShopCopy, SyncReply } from "./shopCloud";
import { createPosStore } from "./store";

let server: Awaited<ReturnType<typeof openDatabase>>;
const open: { close: () => void }[] = [];
beforeAll(async () => {
  server = await openDatabase();
}, 30_000);
afterAll(() => server.close());
afterEach(() => {
  open.splice(0).forEach((store) => store.close());
  vi.restoreAllMocks();
});

async function newUser(anonymous = false): Promise<User> {
  const id = createId();
  await server.addUser(id);
  return { id, anonymous };
}
function cloudFor(user: User | null): ShopCloud {
  const call = <T>(name: string, values?: Record<string, unknown>) =>
    server.rpc(user, name, values) as Promise<T>;
  return {
    read: () => call<ShopCopy | null>("read_shop"),
    start: (state) => call("start_shop", { first_copy: state }),
    sync: (device, after, changes) =>
      call<SyncReply | null>("sync_shop", {
        incoming_device: device,
        after_seq: after,
        changes: JSON.stringify(
          changes.map(({ id, at, action }) => ({ id, at, action })),
        ),
      }),
    replace: async (base, state) =>
      Number(await call("replace_shop", { base_seq: base, new_copy: state })),
    saveCopy: (seq, state) =>
      call("save_shop_copy", { at_seq: seq, new_copy: state }),
  };
}

type Device = ReturnType<typeof createPosStore> & {
  connect: (on: boolean) => void;
  cloud: ShopCloud;
};
function device(user: User, name = createId()): Device {
  let on = true;
  const cloud = cloudFor(user);
  const store = createPosStore({
    databaseName: name,
    online: () => on,
    shop: cloud,
  });
  open.push(store);
  return { ...store, cloud, connect: (next) => (on = next) };
}
const stateOf = (d: Device) => d.getSnapshot().state!;
const sell = (
  state: State,
  kilos: number,
  more: Partial<Extract<Action, { type: "sale" }>> = {},
): Action => ({
  type: "sale",
  lines: [line(state.rice[0], "Kilo", kilos, false)],
  cash: 1_000_000,
  customer: null,
  wholesale: false,
  ...more,
});
/** The computer starts the shop, and the phone joins it. */
async function pair() {
  const user = await newUser();
  const computer = device(user);
  const phone = device(user);
  await computer.init();
  await phone.init();
  await computer.join("owner@example.com", await computer.cloud.read());
  await phone.join("owner@example.com", await phone.cloud.read());
  return { user, computer, phone };
}
async function settle(...devices: Device[]) {
  for (let round = 0; round < 2; round += 1)
    for (const d of devices) await d.sync();
}
const valid = (state: State) =>
  checkBackup({
    state,
    revision: 1,
    savedAt: new Date().toISOString(),
    sameDevice: null,
  });

test("a sale on one device shows on the other", async () => {
  const { computer, phone } = await pair();
  expect(stateOf(phone)).toEqual(stateOf(computer));
  const id = await phone.dispatch(sell(stateOf(phone), 2));
  await settle(phone, computer);
  expect(stateOf(computer).sales[0].id).toBe(id);
  expect(stateOf(computer).rice[0].stock).toBe(98_000);
  expect(computer.getSnapshot()).toMatchObject({
    status: "Online · All saved",
    email: "owner@example.com",
  });
  expect(stateOf(phone)).toEqual(stateOf(computer));
});

test("offline sales of the same rice all count, and the owner sees the shortage", async () => {
  const { computer, phone } = await pair();
  computer.connect(false);
  phone.connect(false);
  await computer.dispatch(sell(stateOf(computer), 70));
  await phone.dispatch(sell(stateOf(phone), 60));
  // Alone, each device still refuses to sell more than it knows of.
  await expect(phone.dispatch(sell(stateOf(phone), 60))).rejects.toThrow(
    "not enough",
  );
  computer.connect(true);
  phone.connect(true);
  await settle(computer, phone);
  expect(stateOf(computer)).toEqual(stateOf(phone));
  expect(stateOf(phone).rice[0].stock).toBe(-30_000);
  valid(stateOf(phone));
  // Counting the rice and adding it brings the stock back.
  await phone.dispatch({
    type: "deliver",
    riceId: stateOf(phone).rice[0].id,
    grams: 50_000,
  });
  await settle(phone, computer);
  expect(stateOf(computer).rice[0].stock).toBe(20_000);
});

test("a sale made at the old price keeps that price", async () => {
  const { computer, phone } = await pair();
  phone.connect(false);
  const rice = stateOf(phone).rice[0];
  const id = await phone.dispatch(sell(stateOf(phone), 1));
  await computer.dispatch({
    type: "edit",
    rice: { ...rice, retail: rice.retail + 500 },
  });
  await computer.sync();
  phone.connect(true);
  await settle(phone, computer);
  const sale = stateOf(computer).sales.find((s) => s.id === id)!;
  expect(sale.total).toBe(rice.retail);
  expect(stateOf(phone).rice[0].retail).toBe(rice.retail + 500);
  expect(stateOf(phone)).toEqual(stateOf(computer));
  valid(stateOf(phone));
});

test("two edits of one variety keep both changes", async () => {
  const { computer, phone } = await pair();
  const rice = stateOf(phone).rice[0];
  phone.connect(false);
  await phone.dispatch({ type: "edit", rice: { ...rice, low: 7_000 } });
  await computer.dispatch({ type: "edit", rice: { ...rice, retail: 7_700 } });
  await computer.sync();
  phone.connect(true);
  await settle(phone, computer);
  for (const d of [phone, computer])
    expect(stateOf(d).rice[0]).toMatchObject({ low: 7_000, retail: 7_700 });
});

test("a lost answer does not record a sale twice", async () => {
  const { computer, phone } = await pair();
  const real = phone.cloud.sync;
  phone.cloud.sync = async (...values) => {
    await real(...values);
    phone.cloud.sync = real;
    throw new Error("Answer lost after save.");
  };
  const before = stateOf(phone).sales.length;
  await phone.dispatch(sell(stateOf(phone), 1));
  await phone.sync();
  expect(phone.getSnapshot().status).toBe("Saved here · Will retry");
  await settle(phone, computer);
  for (const d of [phone, computer]) {
    expect(stateOf(d).sales).toHaveLength(before + 1);
    expect(stateOf(d).rice[0].stock).toBe(99_000);
  }
});

test("more than one page of offline sales arrives in order and survives a reopen", async () => {
  const { user, computer, phone } = await pair();
  computer.connect(false);
  for (let i = 0; i < 450; i += 1)
    await computer.dispatch(sell(stateOf(computer), 0.1, { cash: 1_000 + i }));
  await phone.dispatch(sell(stateOf(phone), 1));
  computer.connect(true);
  await settle(computer, phone);
  expect(stateOf(phone)).toEqual(stateOf(computer));
  expect(stateOf(phone).rice[0].stock).toBe(54_000);
  // A new device starts from the online copy and the changes after it.
  const tablet = device(user);
  await tablet.init();
  await tablet.join("owner@example.com", await tablet.cloud.read());
  expect(stateOf(tablet)).toEqual(stateOf(phone));
}, 60_000);

test("keeps offline changes of a shared shop after a reopen", async () => {
  const user = await newUser();
  const name = createId();
  const first = device(user, name);
  await first.init();
  await first.join("owner@example.com", null);
  await first.dispatch(sell(stateOf(first), 1));
  await first.sync();
  first.connect(false);
  await first.dispatch(sell(stateOf(first), 2));
  const kept = stateOf(first);
  first.close();
  const again = device(user, name);
  again.connect(false);
  await again.init();
  expect(stateOf(again)).toEqual(kept);
  expect(again.getSnapshot().email).toBe("owner@example.com");
  again.connect(true);
  await again.sync();
  const reply = await again.cloud.sync(createId(), 1, []);
  expect(reply?.changes).toHaveLength(2);
});

test("restoring the samples reaches every device and needs the internet", async () => {
  const { computer, phone } = await pair();
  await phone.dispatch(sell(stateOf(phone), 5));
  await settle(phone, computer);
  computer.connect(false);
  await expect(computer.resetDemo()).rejects.toThrow("Connect to the internet");
  expect(stateOf(computer).rice[0].stock).toBe(95_000);
  // A sale made on the phone meanwhile is kept.
  phone.connect(false);
  await phone.dispatch(sell(stateOf(phone), 3));
  computer.connect(true);
  await computer.resetDemo();
  phone.connect(true);
  await settle(phone, computer);
  expect(stateOf(phone).rice[0].stock).toBe(97_000);
  expect(stateOf(phone)).toEqual(stateOf(computer));
});

test("two tabs of one device share the changes without doubling them", async () => {
  const user = await newUser();
  const name = createId();
  const [a, b] = [device(user, name), device(user, name)];
  await a.init();
  await b.init();
  await a.join("owner@example.com", null);
  await b.refresh();
  expect(b.getSnapshot().email).toBe("owner@example.com");
  await a.dispatch(sell(stateOf(a), 1));
  await b.dispatch(sell(stateOf(b), 1));
  await settle(a, b);
  await a.refresh();
  await b.refresh();
  expect(stateOf(a).rice[0].stock).toBe(98_000);
  expect(stateOf(b)).toEqual(stateOf(a));
});

test("a device that stops sharing goes back to samples, and the shop stays", async () => {
  const { computer, phone } = await pair();
  await phone.dispatch(sell(stateOf(phone), 4));
  await phone.leave();
  expect(phone.getSnapshot().email).toBeUndefined();
  expect(stateOf(phone).rice[0].stock).toBe(100_000);
  await computer.sync();
  expect(stateOf(computer).rice[0].stock).toBe(96_000);
});

test("only the signed-in owner can reach a shop", async () => {
  const { user } = await pair();
  await expect(cloudFor(null).read()).rejects.toThrow("permission denied");
  await expect(cloudFor(await newUser(true)).read()).rejects.toThrow(
    "Sign in to share records",
  );
  const other = cloudFor(await newUser());
  expect(await other.read()).toBeNull();
  expect(await other.sync(createId(), 0, [])).toBeNull();
  expect(await other.replace(1, seed())).toBe(0);
  expect(await cloudFor(user).start(seed())).toBe(false);
  await expect(
    server.db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select * from pos_private.shops");
    }),
  ).rejects.toThrow("permission denied");
});

test("the online copy is only replaced by a newer one", async () => {
  const cloud = cloudFor(await newUser());
  await cloud.start(seed());
  const sale: Change = {
    id: createId(),
    at: Date.now(),
    action: sell(seed(), 1),
  };
  await cloud.sync(createId(), 1, [sale]);
  await cloud.saveCopy(9, seed());
  expect((await cloud.read())!.seq).toBe(1);
  await cloud.saveCopy(2, merge(seed(), sale));
  expect((await cloud.read())!.seq).toBe(2);
});

const change = (action: Action, at = Date.now()): Change => ({
  id: createId(),
  at,
  action,
});

test("money collected twice is kept, shown as extra and can be cancelled", () => {
  const state = seed();
  const customer = "Mang Tony";
  const amount = balance(state, customer);
  const pay = () => change({ type: "pay", customer, amount });
  const first = pay();
  const both = [first, pay()].reduce(merge, state);
  expect(balance(both, customer)).toBe(-amount);
  valid(both);
  const fixed = merge(both, change({ type: "voidPayment", id: first.id }));
  expect(balance(fixed, customer)).toBe(0);
  // Cancelling the same entry on both devices changes nothing more.
  const again = change({ type: "voidPayment", id: first.id });
  expect(merge(fixed, again)).toBe(fixed);
});

test("tells the owner when a change no longer fits", () => {
  const state = seed();
  const unknown = sell(state, 1);
  if (unknown.type === "sale") unknown.lines[0].riceId = "gone";
  const skipped = merge(state, change(unknown));
  expect(skipped.sales).toBe(state.sales);
  expect(skipped.notices).toHaveLength(1);
  valid(skipped);
  const cleared = apply(skipped, {
    type: "dismissNotice",
    id: skipped.notices![0].id,
  });
  expect(cleared.notices).toEqual([]);

  const add = change({
    type: "addRice",
    rice: { ...state.rice[0], name: "Malagkit" },
  });
  const twice = [add, { ...add, id: createId() }].reduce(merge, state);
  expect(twice.rice.slice(-2).map((r) => r.name)).toEqual([
    "Malagkit",
    "Malagkit (2)",
  ]);
});

test("a late sale takes its place by time and flags a closed day", () => {
  const now = Date.parse("2026-12-22T09:00:00Z");
  const state = seed(now);
  const closed = merge(
    state,
    change({ type: "close", day: "2026-12-22", opening: 0, counted: 0 }, now),
  );
  const recent = merge(closed, change(sell(state, 1), now + 1_000));
  expect(recent.notices).toBeUndefined();
  const late = change(sell(state, 1), now - 1_000);
  const merged = merge(recent, late);
  expect(merged.sales[1].id).toBe(late.id);
  expect(merged.notices![0].text).toContain("after that day was closed");
  expect(merged.closings![0]).toBe(closed.closings![0]);
});
