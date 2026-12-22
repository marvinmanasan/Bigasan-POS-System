import { test, expect, type Page } from "@playwright/test";
import { exampleCount } from "../src/demoData";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const fill = (page: Page, nth = 0) =>
  button(page, "Fill Demo Data").nth(nth).click();
// Reports has its own button behind the dialog.
const fillDialog = (page: Page) =>
  dialog(page).getByRole("button", { name: "Fill Demo Data" }).click();
const nav = (page: Page, name: string) =>
  page.locator("nav").getByRole("button", { name, exact: true }).click();
const dialog = (page: Page) => page.getByRole("dialog");

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await expect(page.locator(".sell")).toBeVisible();
});

test("every example sale is ready to complete", async ({ page }) => {
  await page.locator(".sell").click();
  const seen = new Set<string>();
  for (let n = 0; n < exampleCount; n++) {
    await fill(page);
    seen.add((await page.locator(".demo-fill span").textContent())!);
    await button(page, "Complete Sale").click();
    await expect(dialog(page)).toContainText("Sale Receipt");
    await button(page, "New Sale").click();
  }
  expect(seen.size).toBe(exampleCount);
});

test("a second tap replaces the first example", async ({ page }) => {
  await page.locator(".sell").click();
  await fill(page);
  await expect(page.locator(".co-total")).toContainText("₱270.00");
  await expect(page.locator(".co-change-due")).toContainText("₱230.00");
  await fill(page);
  await expect(page.locator(".co-lines li")).toHaveCount(2);
  await fill(page);
  await expect(page.locator(".co-lines li")).toHaveCount(1);
  await expect(page.locator("#co-reference")).toHaveValue("1012 345 678901");
});

test("fills the stock and customer forms", async ({ page }) => {
  await nav(page, "Stock");
  await button(page, "Add Stock").first().click();
  await fill(page);
  await dialog(page).getByRole("button", { name: "Add Stock" }).click();
  await expect(page.locator(".toast")).toContainText("Stock added");
  await button(page, "Remove Stock").first().click();
  await fill(page);
  await button(page, "Review Removal").click();
  await button(page, "Confirm Removal").click();
  await expect(page.locator(".toast")).toContainText("Stock removed");
  await button(page, "Edit Dinorado").click();
  await fill(page);
  await button(page, "Save Changes").click();
  await expect(page.locator(".row.stock").first()).toContainText("₱62.00");
  for (const name of ["Malagkit", "Brown Rice"]) {
    await button(page, "Add Rice Variety").click();
    await fill(page);
    await button(page, "Add Variety").click();
    await expect(page.locator(".panel")).toContainText(name);
  }

  await nav(page, "Credit");
  await button(page, "Add Customer").click();
  await fill(page);
  await dialog(page).getByRole("button", { name: "Add Customer" }).click();
  await expect(page.locator(".panel")).toContainText("Kuya Ben");
  await page.locator(".row", { hasText: "Mang Tony" }).click();
  await fill(page);
  await button(page, "Record Payment").click();
  await expect(page.locator(".toast")).toContainText("Payment recorded");
});

test("fills the report and settings forms", async ({ page }) => {
  await nav(page, "Reports");
  await button(page, "Add Expense").click();
  await fillDialog(page);
  await button(page, "Save Expense").click();
  await expect(page.locator(".toast")).toContainText("Expense recorded");
  await button(page, "Close Today").click();
  await fillDialog(page);
  await expect(dialog(page)).toContainText("Short by ₱20.00");
  await fillDialog(page);
  await expect(dialog(page)).toContainText("Drawer matches the records.");
  await button(page, "Save Closing").click();
  await expect(page.locator(".toast")).toContainText("Day closed");

  await nav(page, "Settings");
  await fill(page, 0);
  await button(page, "Save Store Details").click();
  await expect(page.locator("aside")).toContainText("Bigasan ni Aling Rosa");
  await fill(page, 1);
  await expect(page.locator(".settings")).toContainText("demo PIN is 2468");
  await button(page, "Turn On PIN").click();
  await expect(page.getByText(/^On\. The PIN/)).toBeVisible();
});

test("disappears once the shop has its own records", async ({ page }) => {
  await nav(page, "Settings");
  await button(page, "Start Setup").click();
  await dialog(page).getByRole("button", { name: "Fill Demo Data" }).click();
  await button(page, "Start With My Shop").click();
  await expect(page.locator(".hero")).toContainText("Bigasan ni Aling Rosa");
  await page.locator(".sell").click();
  await expect(page.locator(".co-page")).toBeVisible();
  await expect(button(page, "Fill Demo Data")).toHaveCount(0);
});

test("fills Reports for a new shop without changing its records", async ({
  page,
}) => {
  await nav(page, "Settings");
  await button(page, "Start Setup").click();
  await dialog(page).getByRole("button", { name: "Fill Demo Data" }).click();
  await button(page, "Start With My Shop").click();
  await nav(page, "Reports");
  await expect(page.locator(".insight .empty")).toHaveCount(5);
  await fill(page);
  await expect(page.locator(".demo-fill")).toContainText("sample numbers");
  for (const range of ["Today", "7 Days", "30 Days", "This Month"]) {
    await button(page, range).click();
    await expect(page.locator(".insight")).toHaveCount(5);
    await expect(page.locator("main .empty")).toHaveCount(0);
  }
  await expect(button(page, "Close Today")).toHaveCount(0);
  await button(page, "Show Saved Records").click();
  await expect(page.locator(".insight .empty")).toHaveCount(5);
  await fill(page);
  await nav(page, "Home");
  await expect(page.locator(".stats")).toContainText("0 sales");
});
