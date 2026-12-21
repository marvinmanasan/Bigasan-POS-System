import { test, expect } from "@playwright/test";
import type { State } from "../src/ledger";

test("pitch, offline restart, 20 sales, reconnect, restore", async ({
  page,
  context,
}) => {
  const live = process.env.LIVE_SYNC === "1";
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const nav = (name: string) =>
    page.locator("nav").getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const saved = async () => {
    if (live) await expect(page.locator(".status")).toContainText("All saved");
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
  await expect(page.locator(".row")).toHaveCount(28);
  const response = live
    ? page.waitForResponse(
        (r) =>
          r.url().endsWith("/rpc/save_demo_snapshot") &&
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
    expect(sales).toHaveLength(28);
    expect(new Set(sales.map((s) => s.id)).size).toBe(28);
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
});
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
