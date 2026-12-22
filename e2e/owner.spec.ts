import { test, expect, type Page } from "@playwright/test";
import { seed } from "../src/ledger";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await expect(page.locator(".sell")).toBeVisible();
});

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const nav = (page: Page, name: string) =>
  page.locator("nav").getByRole("button", { name, exact: true }).click();

async function startSale(page: Page) {
  await page.locator(".sell").click();
  await page.locator(".co-variety").first().click();
  await page.getByRole("button", { name: "Set quantity to 2" }).click();
}

test("GCash sale with a discount prints the store details", async ({
  page,
}) => {
  await startSale(page);
  await page.getByText("Add discount").click();
  await page.locator("#co-discount").fill("20");
  await expect(page.locator(".co-total")).toContainText("100.00");
  await button(page, "GCash").click();
  await page.locator("#co-reference").fill("1012 345 678901");
  await button(page, "Complete Sale").click();
  const receipt = page.getByRole("dialog");
  await expect(receipt).toContainText("Demo Bigasan");
  await expect(receipt).toContainText("Discount");
  await expect(receipt).toContainText("GCash · Ref 1012 345 678901");
  await expect(button(page, "Print")).toBeVisible();
  await button(page, "Close").click();
  await nav(page, "Home");
  await expect(page.locator(".stats")).toContainText("+ ₱100.00 GCash/Maya");
  const gcash = seed().sales.filter((s) => s.method === "GCash").length;
  await nav(page, "Sales History");
  await button(page, "All Sales").click();
  await page
    .getByRole("group", { name: "Show by payment" })
    .getByRole("button", { name: /^GCash/ })
    .click();
  await expect(
    page.getByText(new RegExp(`^${gcash + 1} receipts`)),
  ).toBeVisible();
});

test("credit down payment, undo and owner PIN on cancel", async ({ page }) => {
  await startSale(page);
  await page
    .getByRole("group", { name: "Payment type" })
    .getByRole("button", { name: "Credit" })
    .click();
  await page.locator("#co-customer").selectOption("Aling Nena");
  await page.locator("#co-down").fill("50");
  await expect(page.locator(".co-summary")).toContainText("₱70.00");
  await button(page, "Complete Sale").click();
  const receipt = page.getByRole("dialog");
  await expect(receipt).toContainText("Down payment");
  await page.getByRole("button", { name: /Undo Sale/ }).click();
  await expect(page.getByRole("status")).toContainText("Sale undone");

  await page.locator("nav").getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("PIN", { exact: true }).fill("2468");
  await page.getByLabel("Repeat PIN").fill("2468");
  await button(page, "Turn On PIN").click();
  await expect(page.getByText(/^On\. The PIN/)).toBeVisible();

  await nav(page, "Sales History");
  // The undone sale stays first as Cancelled. Open the next receipt.
  await expect(page.locator(".row").first()).toContainText("Cancelled");
  await page.locator(".row").nth(1).click();
  await button(page, "Cancel Sale").click();
  await page.getByRole("textbox", { name: "Owner PIN" }).fill("1111");
  await button(page, "Unlock").click();
  await expect(page.getByRole("alert")).toContainText("Wrong PIN");
  await page.getByRole("textbox", { name: "Owner PIN" }).fill("2468");
  await button(page, "Unlock").click();
  await expect(page.getByText("Cancel this sale?")).toBeVisible();
});

test("reports, expenses, closing and customer details", async ({ page }) => {
  await nav(page, "Reports");
  await expect(page.getByText("Best Sellers")).toBeVisible();
  await button(page, "Add Expense").click();
  await page.getByLabel("Amount (₱)").fill("150");
  await button(page, "Save Expense").click();
  await button(page, "Today").click();
  await expect(page.locator(".stats")).toContainText("₱150.00");
  await button(page, "Close Today").click();
  await page.getByLabel("Starting cash (₱)").fill("0");
  // ₱175 cash collected today minus the ₱150 expense.
  await expect(page.getByRole("dialog")).toContainText("₱25.00");
  await page.getByLabel("Counted cash (₱)").fill("20");
  await expect(page.getByText("Short by ₱5.00")).toBeVisible();
  await button(page, "Save Closing").click();
  await expect(page.locator(".badge.red").first()).toContainText("Short ₱5.00");

  await nav(page, "Credit");
  await expect(page.getByText(/^\d+ days? late$/)).toBeVisible();
  await button(page, "Add Customer").click();
  await page.getByLabel("Customer name").fill("Kuya Ben");
  await page.getByLabel("Phone (optional)").fill("0917 123 4567");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add Customer" })
    .click();
  await expect(page.getByText("0917 123 4567")).toBeVisible();
});

test("Filipino labels and supplier delivery cost", async ({ page }) => {
  await nav(page, "Stock");
  await page.getByRole("button", { name: "Add Stock" }).first().click();
  await page.getByPlaceholder("0", { exact: true }).fill("50");
  await page.getByLabel("Total cost paid (₱, optional)").fill("2600");
  await expect(page.getByText("Cost per kilo becomes ₱50.67")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add Stock" })
    .click();
  await expect(page.getByText("Cost ₱50.67/kg")).toBeVisible();

  await page.locator("nav").getByRole("button", { name: "Settings" }).click();
  await button(page, "Filipino").click();
  await expect(page.locator("nav")).toContainText("Magbenta");
  await expect(page.locator("h1")).toHaveText("Settings");
  await page.reload();
  await expect(page.locator("nav")).toContainText("Ulat");
  await page.locator("nav").getByRole("button", { name: "Settings" }).click();
  await button(page, "English").click();
  await expect(page.locator("nav")).toContainText("Reports");
});
