import { test, expect } from "@playwright/test";
import { seed, type State } from "../src/ledger";

/** Receipts in the fictional starting records. */
const samples = seed().sales.length;

test(
  "pitch, offline restart, 20 sales, reconnect, restore",
  { tag: "@cloud" },
  async ({ page, context }) => {
    const live = process.env.LIVE_SYNC === "1";
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const nav = (name: string) =>
      page.locator("nav").getByRole("button", { name, exact: true }).click();
    const dialog = page.getByRole("dialog");
    const saved = async () => {
      if (live)
        await expect(page.locator(".status")).toContainText("All saved");
    };
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await expect(page.locator(".hero")).toBeVisible();
    await saved();
    await page.locator(".sell").click();
    await page.locator(".co-variety").first().click();
    await btn("Gantang").click();
    await page.locator("#co-quantity").fill("2");
    await page.locator("#co-cash").fill("500");
    await expect(page.locator(".co-change")).toContainText("230.00");
    await btn("Complete Sale").click();
    await expect(dialog).toContainText("270.00");
    await expect(dialog).toContainText("4.5 kg");
    await btn("Close").click();
    // After a sale the app stays on Sell Rice for the next customer.
    await expect(page.locator(".co-page")).toBeVisible();
    await nav("Home");
    await expect(page.locator(".columns")).toContainText("95.5 kg");
    await page.setViewportSize({ width: 390, height: 844 });
    await nav("Sell Rice");
    await page.locator(".co-variety").first().click();
    await page.locator("#co-quantity").fill("10");
    await btn("Payment").click();
    await page
      .locator(".co-summary")
      .getByRole("button", { name: "Credit" })
      .click();
    await page.locator("#co-customer").selectOption({ label: "Aling Nena" });
    await btn("Complete Sale").click();
    await expect(dialog).toContainText("600.00");
    await btn("Close").click();
    // Phones hide the nav on Sell Rice; Back returns to it.
    await btn("Back").click();
    await nav("Credit");
    const customer = page.locator(".row").filter({ hasText: "Aling Nena" });
    await customer.click();
    await page.getByLabel("Payment Amount").fill("200");
    await btn("Record Payment").click();
    await expect(customer).toContainText("400.00");
    await customer.click();
    await expect(dialog).toContainText("200.00");
    await btn("Close").click();
    await nav("Stock");
    await expect(page.locator(".stock").first()).toContainText("85.5 kg");
    await saved();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator(".status")).toContainText("Offline");
    for (let i = 0; i < 20; i++) {
      if (i === 0) await nav("Sell Rice");
      else await btn("New Sale").click();
      await page.locator(".co-variety").first().click();
      await page.locator("#co-quantity").fill("1");
      await btn("Exact amount").click();
      await btn("Complete Sale").click();
      await expect(dialog).toContainText("60.00");
    }
    const offline = await context.newPage();
    await offline.goto("/");
    await expect(offline.locator(".columns")).toContainText("65.5 kg");
    await offline.close();
    await page.reload();
    await nav("History");
    await btn("All Sales").click();
    await expect(
      page.getByText(new RegExp(`^${samples + 22} receipts`)),
    ).toBeVisible();
    await expect(page.locator(".row")).toHaveCount(30);
    const response = live
      ? page.waitForResponse(
          (r) =>
            /\/rpc\/save_demo_(snapshot|changes)$/.test(r.url()) &&
            r.request().method() === "POST" &&
            r.ok(),
        )
      : null;
    await context.setOffline(false);
    await saved();
    for (let i = 0; i < 5; i++) {
      await context.setOffline(true);
      await context.setOffline(false);
      await saved();
    }
    if (response) {
      const r = await response;
      expect(r.url()).toContain("save_demo_changes");
      expect(r.request().postDataJSON().changes.sales).toHaveLength(20);
      const h = await r.request().allHeaders();
      const endpoint =
        r.url().split("/rpc/")[0] + "/demo_snapshots?select=state,revision";
      const read = await context.request.get(endpoint, {
        headers: { apikey: h.apikey, authorization: h.authorization },
      });
      expect(read.ok()).toBe(true);
      const rows = (await read.json()) as { state: State; revision: number }[];
      expect(rows).toHaveLength(1);
      expect(rows[0].revision).toBe(24);
      const { sales, rice, payments } = rows[0].state;
      expect(sales).toHaveLength(samples + 22);
      expect(new Set(sales.map((s) => s.id)).size).toBe(samples + 22);
      expect(rice[0].stock).toBe(65500);
      expect(payments[0].amount).toBe(20000);
      const unauthorized = await context.request.get(endpoint, {
        headers: { apikey: h.apikey },
      });
      expect([401, 403]).toContain(unauthorized.status());
    }
    await page.locator(".row").first().click();
    await btn("Cancel Sale").click();
    await btn("Yes, Cancel Sale").click();
    await expect(page.locator(".row").first()).toContainText("Cancelled");
    await nav("Stock");
    await expect(page.locator(".stock").first()).toContainText("66.5 kg");
    await page.locator(".stock").first().getByText("Add Stock").click();
    await dialog.locator("select").selectOption("Sack");
    await dialog.getByLabel("Quantity").fill("3");
    await dialog.getByRole("button", { name: "Add Stock" }).click();
    await expect(page.locator(".stock").first()).toContainText("216.5 kg");
    for (let i = 0; i < 2; i++) {
      await btn("Settings").click();
      await btn("Restore Demo Data").click();
      await btn("Restore Data").click();
      await expect(page.locator(".columns")).toContainText("100 kg");
      await expect(page.locator(".stats")).toContainText("695.00");
      await saved();
    }
    expect(errors).toEqual([]);
  },
);
test("keyboard, mixed wholesale basket, unavailable storage and correction", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.locator("nav").getByText("Stock").click();
  await button("Edit Dinorado").click();
  await page.getByLabel("Sack weight").fill("25");
  await button("Save Changes").click();
  await expect(page.locator(".stock").first()).toContainText("25 kg/sack");
  await page.locator("nav").getByRole("button", { name: "Sell Rice" }).focus();
  await page.keyboard.press("Enter");
  await button("Wholesale").click();
  await page.locator(".co-variety").first().click();
  await button("Sack").click();
  await page.locator("#co-quantity").fill("5");
  await expect(button("Complete Sale")).toBeDisabled();
  await page.locator("#co-quantity").fill("1");
  await button("Add Another Rice").click();
  await page.locator(".co-variety").nth(1).click();
  await page.locator("#co-quantity").fill("1");
  await button("Exact amount").click();
  await expect(page.locator("#co-cash")).toHaveValue("1451.00");
  await button("Back").click();
  await button("Keep selling").click();
  await expect(button("Complete Sale")).toBeEnabled();
  // Simulate losing the saved row inside this disposable Playwright profile.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("bigasan-pos-demo");
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("snapshots", "readwrite");
          tx.objectStore("snapshots").delete("demo");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
        request.onerror = () => reject(request.error);
      }),
  );
  await button("Complete Sale").click();
  await expect(page.getByRole("alert")).toContainText("Could not save");
  await expect(page.getByText("Sale Receipt")).toHaveCount(0);
});

test("adding a new customer cannot silently charge an existing namesake", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".sell").click();
  await page.locator(".co-variety").first().click();
  await page.locator("#co-quantity").fill("1");
  await page
    .locator(".co-summary")
    .getByText("Credit", { exact: true })
    .click();
  await page.getByText("Add new customer").click();
  const name = page.getByLabel("Customer name");
  const complete = page.getByRole("button", { name: "Complete Sale" });
  await name.fill("  mang   TONY ");
  await expect(complete).toBeDisabled({ timeout: 1500 });
  await expect(page.getByRole("alert")).toContainText("already");
  await name.fill("Mang Tony B");
  await complete.click();
  await expect(page.getByRole("dialog")).toContainText("Mang Tony B");
  await page.getByRole("button", { name: "Close" }).click();
  await page.locator("nav").getByText("Credit").click();
  await expect(
    page
      .locator(".row")
      .filter({ has: page.getByText("Mang Tony", { exact: true }) }),
  ).toContainText("900.00");
});

test(
  "live recovery previews the latest sale on a fresh browser and rejects stale or wrong codes",
  { tag: "@cloud" },
  async ({ page, browser }) => {
    test.skip(
      process.env.LIVE_SYNC !== "1",
      "Requires a configured Supabase project",
    );
    const settings = async (p: typeof page) => {
      await p.getByRole("button", { name: "Settings", exact: true }).click();
      await expect(p.locator(".status")).toContainText("All saved");
    };
    await page.goto("/");
    await settings(page);
    await page.getByText("Recovery Code", { exact: true }).click();
    await page.getByText("Create New Code").click();
    const code = await page.getByLabel("Private recovery code").inputValue();
    await page.getByText("Done", { exact: true }).click();
    const fresh = await browser.newContext({
      baseURL: "http://localhost:4173",
      viewport: { width: 390, height: 844 },
    });
    try {
      const other = await fresh.newPage();
      await other.goto("/");
      await settings(other);
      await other.getByText("Recover Records", { exact: true }).click();
      const field = other.getByLabel("Recovery code", { exact: true });
      await field.fill("0".repeat(64));
      await other.getByText("Preview Backup").click();
      await expect(other.getByRole("alert")).toContainText("No backup");
      await field.fill(code);
      await other.getByText("Preview Backup").click();
      await expect(other.getByText(`${samples} receipts`)).toBeVisible();
      await page.locator("nav").getByText("Sell Rice").click();
      await page.locator(".co-variety").first().click();
      await page.locator("#co-quantity").fill("1");
      await page.getByText("Exact amount").click();
      await page.getByRole("button", { name: "Complete Sale" }).click();
      await page.getByRole("button", { name: "Close" }).click();
      await expect(page.locator(".status")).toContainText("All saved");
      await other.getByText("Confirm Recovery").click();
      await expect(other.getByRole("alert")).toContainText("backup changed");
      await other.getByText("Preview Backup").click();
      await expect(other.getByText(`${samples + 1} receipts`)).toBeVisible();
      await other.getByText("Confirm Recovery").click();
      await expect(other.locator(".columns")).toContainText("99 kg");
      await expect(other.locator(".status")).toContainText("All saved");
      await other.reload();
      await expect(other.locator(".columns")).toContainText("99 kg");
      await settings(other);
      await other.getByText("Recover Records", { exact: true }).click();
      await expect(other.getByText(/already has records/)).toBeVisible();
    } finally {
      await fresh.close();
    }
  },
);

test("two tabs update idle views and protect checkout drafts", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.locator(".columns")).toContainText("100 kg");
  const deliver = async () => {
    await page
      .locator(".columns .row")
      .filter({ hasText: "Dinorado" })
      .last()
      .click();
    await page.getByLabel("Quantity").fill("1");
    await page.getByRole("button", { name: "Add Stock", exact: true }).click();
  };
  await deliver();
  await expect(other.locator(".columns")).toContainText("101 kg");
  await other.locator(".sell").click();
  await other.locator(".co-variety").first().click();
  await other.locator("#co-quantity").fill("3");
  await deliver();
  await expect(other.locator(".status")).toContainText("Records changed");
  await expect(other.locator("#co-quantity")).toHaveValue("3");
  await other.getByText("Back", { exact: true }).click();
  await other.getByText("Discard", { exact: true }).click();
  await expect(other.locator(".columns")).toContainText("102 kg");
});

test("history pages remain reachable and an open dashboard rolls over at Manila midnight", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.locator(".sell").click();
  for (let i = 0; i < 25; i++) {
    if (i) await page.getByRole("button", { name: "New Sale" }).click();
    await page.locator(".co-variety").first().click();
    await page.locator("#co-quantity").fill("1");
    await page.getByText("Exact amount").click();
    await page.getByRole("button", { name: "Complete Sale" }).click();
  }
  await page.getByRole("button", { name: "Close" }).click();
  await page.locator("nav").getByText("Sales History").click();
  await page.getByRole("button", { name: "All Sales" }).click();
  await expect(page.locator(".row")).toHaveCount(30);
  const newest = await page.locator(".row").first().innerText();
  await page.getByText("Next", { exact: true }).click();
  await expect(page.locator(".row").first()).not.toHaveText(newest);
  const last = (samples + 25) % 30 || 30;
  while (await page.getByText("Next", { exact: true }).isEnabled())
    await page.getByText("Next", { exact: true }).click();
  await expect(page.locator(".row")).toHaveCount(last);
  await page.getByText("Previous", { exact: true }).click();
  await expect(page.locator(".row")).toHaveCount(30);
  const now = await page.evaluate(() => Date.now());
  const midnight = Math.ceil((now + 28800000) / 86400000) * 86400000 - 28800000;
  await page.clock.install({ time: new Date(midnight - 30000) });
  await page.reload();
  await expect(page.locator(".stats")).toContainText("28 sales");
  await page.clock.fastForward(31000);
  await expect(page.locator(".stats")).toContainText("0 sales");
  await expect(page.locator(".stats")).toContainText("1,420.00");
});
