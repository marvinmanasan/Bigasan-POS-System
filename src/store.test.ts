import "fake-indexeddb/auto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, expect, test, vi } from "vitest";
import { checkBackup } from "./backup";
import { checkpoint, changesSince } from "./changes";
import { apply, seed, line, type Action } from "./ledger";
import { createCloud, createPosStore, type DemoSnapshot } from "./store";

const stores: ReturnType<typeof createPosStore>[] = [];

function openStore(options: Parameters<typeof createPosStore>[0]) {
  const store = createPosStore(options);
  stores.push(store);
  return store;
}

afterEach(() => {
  stores.splice(0).forEach((store) => store.close());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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

test("pauses cloud sign-up after a 429 while continuing to save receipts", async () => {
  let now = Date.now();
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  const request = vi.fn(
    async () =>
      new Response(JSON.stringify({ message: "Rate limit reached" }), {
        status: 429,
        headers: { "Retry-After": "120" },
      }),
  );
  vi.stubGlobal("fetch", request);
  const endpoint = "https://rate-limited.example";
  const cloud = createCloud(endpoint, "public-demo-key");
  let online = true;
  let uploaded: DemoSnapshot | undefined;
  const store = openStore({
    databaseName: "cloud-cooldown",
    online: () => online,
    upload: async (snapshot) => {
      if (request.mock.calls.length === 0) await cloud.connected();
      uploaded = snapshot;
      return snapshot.revision;
    },
  });
  await store.init();
  await store.sync();
  expect(request).toHaveBeenCalledTimes(1);
  expect(store.getSnapshot().status).toBe("Saved here · Cloud busy");
  await store.dispatch(cashSale(store));
  online = false;
  await store.sync();
  expect(store.getSnapshot().status).toContain("Offline");
  online = true;
  now += 119_999;
  await store.sync();
  expect(uploaded).toBeUndefined();
  expect(store.getSnapshot().state?.rice[0].stock).toBe(95_500);
  const reopened = createCloud(endpoint, "public-demo-key");
  await expect(reopened.connected()).rejects.toThrow(/cloud is busy/i);
  expect(request).toHaveBeenCalledTimes(1);
  now += 1;
  await store.sync();
  expect(uploaded).toMatchObject({ revision: 2 });
  expect(uploaded?.state).toEqual(store.getSnapshot().state);
  expect(store.getSnapshot().status).toBe("Online · All saved");
  await expect(reopened.connected()).rejects.toThrow(/cloud is busy/i);
  expect(request).toHaveBeenCalledTimes(2);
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
    for (const name of [
      "20261221010000_demo_recovery",
      "20261221020000_incremental_sync",
      "20261221030000_store_records",
    ])
      await db.exec(
        await readFile(
          new URL("../supabase/migrations/" + name + ".sql", import.meta.url),
          "utf8",
        ),
      );
    await db.exec("set role anon");
    await expect(db.query("select public.issue_demo_code()")).rejects.toThrow(
      "permission denied",
    );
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
    await expect(
      db.query("select * from pos_private.recovery"),
    ).rejects.toThrow("permission denied");
    const original = {
      key: "demo" as const,
      deviceId: anotherDevice,
      revision: 2,
      state: seed(),
    };
    await db.query("select public.save_demo_snapshot($1,2,$2)", [
      anotherDevice,
      original.state,
    ]);
    const issued = async () =>
      (
        await db.query<{ code: string }>(
          "select public.issue_demo_code() as code",
        )
      ).rows[0].code;
    const oldCode = await issued();
    const code = await issued();
    const read = async (key: string) =>
      (
        await db.query<{ copy: unknown }>(
          "select public.read_demo_backup($1) as copy",
          [key],
        )
      ).rows[0].copy;
    expect(await read(oldCode)).toBeNull();
    expect(await read("0".repeat(64))).toBeNull();
    expect(checkBackup(await read(code)).sameDevice).toBe(anotherDevice);
    const cursor = checkpoint(original);
    expect(
      (
        await db.query("select public.demo_checkpoint($1) as cursor", [
          anotherDevice,
        ])
      ).rows[0],
    ).toEqual({ cursor });
    const sold = apply(original.state, {
      type: "sale",
      lines: [line(original.state.rice[0], "Kilo", 2, false)],
      cash: 0,
      customer: "Ate Mila",
      wholesale: false,
    });
    const paid = apply(sold, {
      type: "pay",
      customer: "Ate Mila",
      amount: 4000,
    });
    const changed = {
      ...original,
      revision: 5,
      state: apply(paid, { type: "void", id: "demo-sale-4" }),
    };
    const patch = changesSince(changed, cursor);
    const send = async (base: number) =>
      (
        await db.query(
          "select public.save_demo_changes($1,5,$2,$3) as accepted",
          [anotherDevice, base, patch],
        )
      ).rows[0];
    expect(await send(1)).toEqual({ accepted: 0 });
    expect(await send(2)).toEqual({ accepted: 5 });
    expect(await send(2)).toEqual({ accepted: 5 });
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      owner,
    ]);
    const restored = checkBackup(await read(code));
    expect(restored.sameDevice).toBeNull();
    expect(restored.state).toEqual(changed.state);
    expect(changesSince({ ...changed, replacedAt: 4 }, cursor)).toBeNull();
  } finally {
    await db.close();
  }
}, 20_000);

test("an outdated tab cannot erase newer sales with Restore Demo Data", async () => {
  const options = { databaseName: "stale-reset", online: () => false };
  const cashier = openStore(options);
  const older = openStore(options);
  await cashier.init();
  await older.init();
  await cashier.dispatch(cashSale(cashier));
  await expect(older.resetDemo()).rejects.toThrow(/reload/i);
  const reopened = openStore(options);
  await reopened.init();
  expect(reopened.getSnapshot().state?.rice[0].stock).toBe(95500);
  await reopened.resetDemo();
  expect(reopened.getSnapshot().state?.rice[0].stock).toBe(100000);
});
