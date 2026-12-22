import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import { seed } from "../src/ledger";

/** Receipts in the fictional starting records. */
const samples = seed().sales.length;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await expect(page.locator(".sell")).toBeVisible();
});

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const nav = (page: Page, name: string) =>
  page.locator("nav").getByRole("button", { name, exact: true }).click();

async function turnOnPin(page: Page) {
  await nav(page, "Settings");
  await page.getByLabel("PIN", { exact: true }).fill("2468");
  await page.getByLabel("Repeat PIN").fill("2468");
  await button(page, "Turn On PIN").click();
  await expect(page.getByText(/^On\. The PIN/)).toBeVisible();
}
async function unlock(page: Page) {
  await page.getByRole("textbox", { name: "Owner PIN" }).fill("2468");
  await button(page, "Unlock").click();
}

test("number keys pick a rice, then type its quantity", async ({ page }) => {
  await page.locator(".sell").click();
  await expect(page.locator("#co-quantity")).toBeVisible();
  await page.keyboard.press("2");
  const chosen = page.locator('.co-variety[aria-pressed="true"]');
  await expect(chosen).toContainText("Sinandomeng");
  await page.keyboard.press("3");
  await expect(page.locator("#co-quantity")).toHaveValue("3");
  await expect(chosen).toContainText("Sinandomeng");
  await expect(page.locator(".co-total")).toContainText("₱165.00");
});

test("sells by peso amount with the senior discount", async ({ page }) => {
  await page.locator(".sell").click();
  await page.locator(".co-variety").first().click();
  await button(page, "Peso").click();
  await button(page, "Set amount to ₱100").click();
  await expect(page.locator(".co-summary")).toContainText("1.667 kg");
  await button(page, "Senior/PWD 5%").click();
  await button(page, "₱100").click();
  await expect(page.locator(".co-blocker")).toContainText("ID number");
  await page.getByLabel("Senior or PWD ID number").fill("SC-123");
  await expect(page.locator(".co-total")).toContainText("₱95.00");
  await button(page, "Complete Sale").click();
  const receipt = page.getByRole("dialog");
  await expect(receipt).toContainText("Senior/PWD discount · ID SC-123");
  await expect(receipt.locator(".receipt-change")).toContainText("₱5.00");
});

test("the PIN hides profit and cost until unlocked, then locks", async ({
  page,
}) => {
  await turnOnPin(page);
  await nav(page, "Home");
  await expect(page.locator(".stats")).toContainText("3 sales");
  // Setting the PIN does not unlock the owner view.
  await expect(page.locator(".stats")).not.toContainText("profit");
  await nav(page, "Reports");
  const money = page.locator(".insight", { hasText: "Where the Money Went" });
  await expect(money).not.toContainText("₱");
  await expect(page.getByText("earns you the most")).toHaveCount(0);
  await button(page, "Show with PIN").first().click();
  await unlock(page);
  await expect(page.locator(".stats")).toContainText("Gross profit minus");
  await nav(page, "Stock");
  await expect(page.getByText(/Cost ₱/).first()).toBeVisible();
  await button(page, "Lock owner view").click();
  await expect(page.getByText(/Cost ₱/)).toHaveCount(0);
});

test("cancels a wrong expense and a wrong credit payment", async ({ page }) => {
  await nav(page, "Reports");
  await page
    .getByRole("button", { name: /^Cancel Delivery/ })
    .first()
    .click();
  await button(page, "Yes, Cancel Entry").click();
  await expect(page.locator(".row.off")).toContainText("Cancelled");

  await nav(page, "Credit");
  await page.locator("button.row", { hasText: "Mang Tony" }).click();
  await button(page, "Cancel payment ₱450.00").click();
  await button(page, "Yes, Cancel Entry").click();
  await expect(
    page.locator("button.row", { hasText: "Mang Tony" }),
  ).toContainText("₱1,350.00");
});

test("a date filter shows older sales and Home clears it", async ({ page }) => {
  await nav(page, "Sales History");
  await page.getByLabel("From").fill("2020-01-01");
  await expect(button(page, "All Sales")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.getByText(new RegExp(`^${samples} receipts`)),
  ).toBeVisible();
  await button(page, "Today").click();
  await expect(page.getByText(/^3 receipts/)).toBeVisible();
});

test("a backup file restores the records it holds", async ({ page }) => {
  await nav(page, "Settings");
  const saved = page.waitForEvent("download");
  await button(page, "Save Backup File").click();
  const file = await (await saved).path();
  expect(JSON.parse(await readFile(file, "utf8")).app).toBe("bigasan-pos");

  await nav(page, "Reports");
  await button(page, "Add Expense").click();
  await page.getByLabel("Amount (₱)").fill("999");
  await button(page, "Save Expense").click();
  await expect(page.getByText("₱999.00").first()).toBeVisible();

  await nav(page, "Settings");
  const picker = page.locator('input[type="file"]');
  await picker.setInputFiles({
    name: "notes.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByRole("alert")).toContainText("not a complete");
  await picker.setInputFiles(file);
  await expect(page.locator(".notice")).toContainText(`${samples} receipts`);
  await button(page, "Replace Records").click();
  await expect(page.locator(".sell")).toBeVisible();
  await nav(page, "Reports");
  await expect(page.getByText("₱999.00")).toHaveCount(0);
});

test("the owner starts with their own rice", async ({ page }) => {
  await nav(page, "Settings");
  await button(page, "Start Setup").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Store name").fill("Bigasan ni Ana");
  for (let left = 5; left > 1; left--)
    await sheet
      .getByRole("button", { name: /^Remove / })
      .last()
      .click();
  await sheet.getByLabel("Rice name").fill("Coco Pandan");
  await sheet.getByLabel("Price (₱/kg)").fill("62");
  await button(page, "Start With My Shop").click();
  await expect(page.locator(".hero")).toContainText("Bigasan ni Ana");
  await expect(page.locator(".stats")).toContainText("₱0.00");
  await page.locator(".sell").click();
  await expect(page.locator(".co-variety")).toHaveCount(1);
  await expect(page.locator(".co-variety")).toContainText("₱62.00");
});

test("this device can open on Sell Rice", async ({ page }) => {
  await nav(page, "Settings");
  await page
    .getByRole("group", { name: "First Screen" })
    .getByRole("button", { name: "Sell Rice" })
    .click();
  await page.reload();
  await expect(page.locator("#co-heading")).toBeVisible();
});

test("the customer statement prints without the payment form", async ({
  page,
}) => {
  await nav(page, "Credit");
  await page.locator("button.row", { hasText: "Mang Tony" }).click();
  await page.emulateMedia({ media: "print" });
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("Demo Bigasan")).toBeVisible();
  await expect(sheet.getByLabel("Payment Amount")).toBeHidden();
  await expect(sheet.getByText("Payment History")).toBeVisible();
});
