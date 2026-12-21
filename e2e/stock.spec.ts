import { test, expect } from "@playwright/test";
import type { State } from "../src/ledger";

test(
  "offline variety, delivery, removal, sale, archive and restore",
  { tag: "@cloud" },
  async ({ page, context }) => {
    const live = process.env.LIVE_SYNC === "1";
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const nav = (name: string) =>
      page.locator("nav").getByRole("button", { name, exact: true }).click();
    const row = page.locator(".stock").filter({ hasText: "Malagkit" });
    const item = page.locator(".co-variety").filter({ hasText: "Malagkit" });
    const modal = page.getByRole("dialog");
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    if (live) await expect(page.locator(".status")).toContainText("All saved");
    await context.setOffline(true);
    await nav("Stock");
    await btn("Add Rice Variety").click();
    for (const [label, value] of [
      ["Rice name", "Malagkit"],
      ["Retail (₱/kg)", "70"],
      ["Wholesale (₱/kg)", "62"],
      ["Sack weight", "10"],
      ["Opening stock", "0"],
    ])
      await modal.getByLabel(label).fill(value);
    await btn("Add Variety").click();
    await row.getByText("Add Stock").click();
    await modal.locator("select").selectOption("Sack");
    await modal.getByLabel("Quantity").fill("1");
    await modal.getByText("Add Stock", { exact: true }).last().click();
    await expect(row.locator("b")).toHaveText("10 kg");
    await row.getByText("Remove Stock").click();
    await modal.getByLabel("Quantity").fill("11");
    await modal.getByLabel("Reason").fill("Damaged sack");
    await expect(btn("Review Removal")).toBeDisabled();
    await modal.locator("select").selectOption("Gantang");
    await modal.getByLabel("Quantity").fill("2");
    await btn("Review Removal").click();
    await btn("Go Back").click();
    await expect(row.locator("b")).toHaveText("10 kg");
    await btn("Review Removal").click();
    await btn("Confirm Removal").click();
    await expect(row.locator("b")).toHaveText("5.5 kg");
    await nav("Sell Rice");
    await item.click();
    await page.locator("#co-quantity").fill("5.5");
    await btn("Exact amount").click();
    await btn("Complete Sale").click();
    await expect(modal).toContainText("385.00");
    await btn("Close").click();
    await nav("Stock");
    await row.getByText("Archive").click();
    await btn("Archive Variety").click();
    await expect(row).toHaveCount(0);
    await page.reload();
    await nav("Sell Rice");
    await expect(page.locator(".co-variety").first()).toBeVisible();
    await expect(item).toHaveCount(0);
    await nav("Stock");
    await btn("Add Rice Variety").click();
    await modal.getByLabel("Rice name").fill("malagkit");
    await modal.getByLabel("Retail (₱/kg)").fill("70");
    await modal.getByLabel("Wholesale (₱/kg)").fill("62");
    await btn("Add Variety").click();
    await expect(modal.getByRole("alert")).toContainText("Open Archived");
    await btn("Close").click();
    await btn("Activity").click();
    await expect(
      page.locator(".row").filter({ hasText: "Damaged sack" }),
    ).toContainText("-4.5 kg");
    const response = live
      ? page.waitForResponse(
          (r) =>
            r.url().endsWith("/rpc/save_demo_changes") &&
            r.request().method() === "POST" &&
            r.ok(),
        )
      : null;
    await context.setOffline(false);
    if (response) {
      const r = await response;
      const h = await r.request().allHeaders();
      const read = await context.request.get(
        r.url().split("/rpc/")[0] + "/demo_snapshots?select=state",
        { headers: { apikey: h.apikey, authorization: h.authorization } },
      );
      expect(read.ok()).toBe(true);
      const [{ state }] = (await read.json()) as { state: State }[];
      expect(state.rice.find((i) => i.name === "Malagkit")).toMatchObject({
        archived: true,
        stock: 0,
      });
      expect(state.movements.filter((m) => m.type === "removal")).toMatchObject(
        [{ grams: -4500, reason: "Damaged sack", riceName: "Malagkit" }],
      );
    }
    await btn("Archived").click();
    await page.getByRole("searchbox").fill("MALAG");
    await expect(row).toHaveCount(1);
    await row.getByText("Restore").click();
    await btn("Restore Variety").click();
    await btn("Active").click();
    await expect(row).toContainText("Out of stock");
    await nav("Sales History");
    await page.locator(".row").first().click();
    await expect(modal).toContainText("Malagkit");
  },
);
