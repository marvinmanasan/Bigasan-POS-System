import "fake-indexeddb/auto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, expect, test, vi } from "vitest";
import { line, type Action } from "./ledger";
import { createPosStore, type DemoSnapshot } from "./store";

const stores: ReturnType<typeof createPosStore>[] = [];

function openStore(options: Parameters<typeof createPosStore>[0]) {
  const store = createPosStore(options);
  stores.push(store);
  return store;
}

afterEach(() => {
  stores.splice(0).forEach((store) => store.close());
  vi.restoreAllMocks();
});

function cashSale(
  store: ReturnType<typeof createPosStore>,
): Extract<Action, { type: "sale" }> {
  const rice = store.getSnapshot().state!.rice[0];
  return {
    type: "sale",
    lines: [line(rice, "Gantang", 2, false)],
    cash: 50_000,
    customer: null,
    wholesale: false,
  };
}

test("commits twenty offline sales, keeps them on reopen, and retries a lost acknowledgement", async () => {
  let connected = false;
  let remote: DemoSnapshot | undefined;
  const attempted: number[] = [];
  const options = {
    databaseName: "offline-reopen",
    online: () => connected,
    upload: async (snapshot: DemoSnapshot) => {
      attempted.push(snapshot.revision);
      if (!remote || snapshot.revision > remote.revision) remote = snapshot;
      if (attempted.length === 1) throw new Error("Response lost after save.");
      return remote.revision;
    },
  };
  const original = openStore(options);
  await original.init();
  const startingCount = original.getSnapshot().state!.sales.length;
  expect(original.getSnapshot().state!.rice[0].stock).toBe(100_000);
  for (let index = 0; index < 20; index += 1) {
    await original.dispatch(cashSale(original));
  }
  expect(original.getSnapshot().status).toContain("Offline");
  expect(attempted).toEqual([]);
  original.close();

  const reopened = openStore(options);
  await reopened.init();
  const sales = reopened.getSnapshot().state!.sales;
  expect(sales).toHaveLength(startingCount + 20);
  expect(new Set(sales.map((sale) => sale.id)).size).toBe(sales.length);
  expect(reopened.getSnapshot().state!.rice[0].stock).toBe(10_000);
  connected = true;
  await reopened.sync();
  expect(reopened.getSnapshot().status).toContain("Will retry");
  await reopened.sync();
  for (let retries = 0; retries < 5; retries += 1) await reopened.sync();
  expect(attempted).toEqual([21, 21]);
  expect(remote?.state.sales).toEqual(sales);
  expect(reopened.getSnapshot().status).toBe("Online · All saved");
});

test("serializes local writes and preserves earlier data when validation fails", async () => {
  const store = openStore({
    databaseName: "local-validation",
    online: () => false,
  });
  await store.init();
  const before = store.getSnapshot().state!;
  const action = cashSale(store);
  const first = store.dispatch(action);
  await expect(store.dispatch(action)).rejects.toThrow("already being saved");
  await first;
  const after = store.getSnapshot().state!;
  expect(after.sales).toHaveLength(before.sales.length + 1);
  expect(after.rice[0].stock).toBe(95_500);
  const oversized = line(after.rice[0], "Kilo", 96, false);
  await expect(
    store.dispatch({
      ...action,
      type: "sale",
      lines: [oversized],
      cash: 600_000,
    }),
  ).rejects.toThrow();
  expect(store.getSnapshot().state).toBe(after);
});

test("uploads the newer restore after an older sale upload finishes", async () => {
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(Date.parse("2026-12-21T03:30:00Z"));
  let connected = false;
  let release = () => {};
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  const received: DemoSnapshot[] = [];
  const store = openStore({
    databaseName: "restore-in-flight",
    online: () => connected,
    upload: async (snapshot) => {
      received.push(snapshot);
      if (received.length === 1) await blocked;
      return snapshot.revision;
    },
  });
  await store.init();
  const baseline = store.getSnapshot().state!.sales;
  await store.dispatch(cashSale(store));
  connected = true;
  const uploading = store.sync();
  clock.mockReturnValue(Date.parse("2026-12-22T03:30:00Z"));
  await store.resetDemo();
  const restoredSales = store.getSnapshot().state!.sales;
  expect(restoredSales.map(({ id }) => id)).toEqual(
    baseline.map(({ id }) => id),
  );
  expect(restoredSales.map(({ at }) => at)).toEqual(
    baseline.map(({ at }) => at + 86_400_000),
  );
  release();
  await uploading;
  expect(received.map(({ revision }) => revision)).toEqual([2, 3]);
  expect(received[0].state.sales).toHaveLength(baseline.length + 1);
  expect(received[1].state.sales).toEqual(restoredSales);
  expect(received[1].state.rice[0].stock).toBe(100_000);
  expect(store.getSnapshot().status).toBe("Online · All saved");
});

test("PostgreSQL migration isolates each owner and ignores duplicate or stale cloud revisions", async () => {
  const db = new PGlite();
  const owner = "4d8cf9b2-5d52-4d14-b31b-febc1d80293e";
  const other = "935184a9-954f-4d98-807b-c406ecf90312";
  const device = "ec73811d-e4dd-4649-91fa-1f6bfb44fa82";
  const anotherDevice = "63275e8c-a247-453d-9232-dcdde22d6117";
  const save = (revision: number, state: string, id = device) =>
    db.query("select public.save_demo_snapshot($1, $2, $3)", [
      id,
      revision,
      JSON.stringify({ state }),
    ]);
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
    `);
    await db.query("insert into auth.users values ($1), ($2)", [owner, other]);
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/20261221000000_demo_snapshots.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await db.exec("set role anon");
    await expect(save(1, "unauthorized")).rejects.toThrow("permission denied");
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      owner,
    ]);
    await expect(save(21, "twenty sales")).resolves.toMatchObject({
      rows: [{ save_demo_snapshot: 21 }],
    });
    await expect(
      save(21, "same revision with different payload"),
    ).resolves.toMatchObject({ rows: [{ save_demo_snapshot: 21 }] });
    expect(
      (await db.query("select state from public.demo_snapshots")).rows,
    ).toEqual([{ state: { state: "twenty sales" } }]);
    await expect(save(22, "restore")).resolves.toMatchObject({
      rows: [{ save_demo_snapshot: 22 }],
    });
    await expect(save(21, "stale")).resolves.toMatchObject({
      rows: [{ save_demo_snapshot: 22 }],
    });
    await expect(save(23, "other device", anotherDevice)).rejects.toThrow(
      "another checkout device",
    );
    expect(
      (await db.query("select revision, state from public.demo_snapshots"))
        .rows,
    ).toEqual([{ revision: 22, state: { state: "restore" } }]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      other,
    ]);
    expect(
      (await db.query("select state from public.demo_snapshots")).rows,
    ).toEqual([]);
    await expect(
      save(1, "separate demo", anotherDevice),
    ).resolves.toMatchObject({ rows: [{ save_demo_snapshot: 1 }] });
    expect(
      (await db.query("select owner_id from public.demo_snapshots")).rows,
    ).toEqual([{ owner_id: other }]);
  } finally {
    await db.close();
  }
}, 20_000);
