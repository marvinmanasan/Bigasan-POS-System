import { expect, type Page } from "@playwright/test";

// One whole day in a new shop. The Windows and the Android test both run it.
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const nav = (page: Page, name: string) =>
  page.locator("nav").getByRole("button", { name, exact: true }).click();
const settings = (page: Page) =>
  page.getByRole("button", { name: "Settings", exact: true }).click();

/** No screen of a new shop holds made-up records or offers them. */
export async function startsEmpty(page: Page) {
  await expect(page.getByText("Start your shop")).toBeVisible();
  await expect(page.locator(".stats")).toContainText("0 sales");
  await expect(page.locator(".stats")).toContainText("0 varieties");
  await expect(page.locator(".stats")).toContainText("0 customers");
  const screens = ["Home", "Sell Rice", "Stock", "Credit", "Reports"];
  for (const name of [...screens, "Settings"]) {
    if (name === "Settings") await settings(page);
    else await nav(page, name);
    await expect(page.locator("h1, h2").first()).toBeVisible();
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(/demo|sample|fictional|dinorado|aling nena/i);
    expect(text).not.toMatch(/NaN|undefined|Infinity/);
  }
  await nav(page, "Home");
}

export async function setUpShop(page: Page) {
  await page.getByRole("button", { name: "Set Up My Shop" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Store name").fill("Bigasan ni Rosa");
  const type = async (label: string, values: string[]) => {
    for (const [i, value] of values.entries())
      await sheet.getByLabel(label).nth(i).fill(value);
  };
  await sheet.getByRole("button", { name: "Add Another Variety" }).click();
  await type("Rice name", ["Dinorado", "Jasmine"]);
  await type("Price (₱/kg)", ["60", "65"]);
  await type("Cost (₱/kg, optional)", ["50", "54"]);
  await type("Stock now (kg)", ["100", "50"]);
  await sheet.getByRole("button", { name: "Start With My Shop" }).click();
  await expect(page.locator(".hero")).toContainText("Bigasan ni Rosa");
  await expect(page.getByText("Start your shop")).toHaveCount(0);
  await expect(page.locator(".stats")).toContainText("150 kg");
}

/** Sells the first rice. */
async function sell(page: Page, kilos: string, pay: () => Promise<void>) {
  const from = page.locator(".co-page");
  if (!(await from.isVisible())) await page.locator(".sell").click();
  await page.locator(".co-variety").first().click();
  await page.locator("#co-quantity").fill(kilos);
  // A phone shows the payment as a second step.
  const next = button(page, "Payment");
  if (await next.isVisible()) await next.click();
  await pay();
  await button(page, "Complete Sale").click();
  const receipt = page.getByRole("dialog", { name: "Sale Receipt" });
  await expect(receipt).toContainText("Sale saved");
  await expect(receipt).toContainText("Not an official receipt");
  await expect(receipt).not.toContainText("Demo");
  return receipt;
}
const payment = (page: Page, name: string) =>
  page.locator(".co-summary").getByRole("button", { name }).click();

export async function sellingDay(page: Page) {
  // Cash: 2 kg for ₱120.
  let receipt = await sell(page, "2", () =>
    page.locator("#co-cash").fill("500"),
  );
  await expect(receipt.locator(".receipt-change")).toContainText("₱380.00");
  await button(page, "Close").click();
  // GCash: 1 kg for ₱60.
  receipt = await sell(page, "1", () => payment(page, "GCash"));
  await expect(receipt).toContainText("GCash");
  await button(page, "Close").click();
  // Credit: 5 kg for ₱300, to the first customer of the shop.
  receipt = await sell(page, "5", async () => {
    await payment(page, "Credit");
    await page.getByLabel("Customer name").fill("Crisanto Balete");
  });
  await expect(receipt).toContainText("Crisanto Balete");
  await button(page, "Close").click();
  // A mistake: 10 kg, undone at once.
  receipt = await sell(page, "10", () => page.locator("#co-cash").fill("600"));
  await receipt.getByRole("button", { name: /Undo Sale/ }).click();
  await expect(page.getByText("Sale undone · Stock restored")).toBeVisible();
  const back = button(page, "Back");
  if (await back.isVisible()) await back.click();
  await nav(page, "Home");
  const stats = page.locator(".stats");
  await expect(stats).toContainText("₱480.00");
  await expect(stats).toContainText("3 sales");
  await expect(stats).toContainText("₱300.00");
  await expect(stats).toContainText("142 kg");

  // The customer pays ₱100 of the ₱300.
  await nav(page, "Credit");
  const customer = page.locator(".row").filter({ hasText: "Crisanto Balete" });
  await customer.click();
  await page.getByLabel("Payment Amount").fill("100");
  await button(page, "Record Payment").click();
  await expect(customer).toContainText("₱200.00");

  // One sack arrives.
  await nav(page, "Stock");
  const rice = page.locator(".stock").filter({ hasText: "Dinorado" });
  await expect(rice).toContainText("92 kg");
  await rice.getByText("Add Stock").click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("select").selectOption("Sack");
  await dialog.getByLabel("Quantity").fill("1");
  await dialog.getByRole("button", { name: "Add Stock" }).click();
  await expect(rice).toContainText("142 kg");

  // An expense, then the drawer: ₱120 + ₱100 − ₱50 = ₱170.
  await nav(page, "Reports");
  await button(page, "Add Expense").click();
  await page.getByLabel("Amount (₱)").fill("50");
  await button(page, "Save Expense").click();
  await button(page, "Close Today").click();
  await page.getByLabel("Starting cash (₱)").fill("0");
  await expect(dialog).toContainText("₱170.00");
  await page.getByLabel("Counted cash (₱)").fill("170");
  await button(page, "Save Closing").click();
  await expect(page.getByText("Day closed")).toBeVisible();
  await nav(page, "Home");
}

/** The records of `sellingDay`, for after a restart or on another device. */
export async function showsTheDay(page: Page) {
  const stats = page.locator(".stats");
  await expect(page.locator(".hero")).toContainText("Bigasan ni Rosa");
  await expect(stats).toContainText("₱480.00");
  await expect(stats).toContainText("192 kg");
  await expect(stats).toContainText("₱200.00");
}
