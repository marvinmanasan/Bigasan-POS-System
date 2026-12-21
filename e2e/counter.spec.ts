import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".sell")).toBeVisible();
});

test("a second quantity cannot disappear from a paid basket", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".sell").click();
  await page.locator(".co-variety").first().click();
  await page.getByRole("button", { name: "Set quantity to 2" }).click();
  await page.getByText("Add Another Rice").click();
  await page.getByText("Exact amount").click();
  const pay = page.locator(".co-mobile-pay button");
  await expect(pay).toHaveText("Complete Sale");
  await page.getByRole("button", { name: "Set quantity to 5" }).click();
  await page.screenshot({
    animations: "disabled",
    path: test.info().outputPath("second.png"),
  });
  await expect(pay).toBeDisabled({ timeout: 1000 });
  await expect(page.getByRole("alert")).toContainText("Choose rice");
  await page.locator(".co-variety").nth(1).click();
  await expect(page.locator(".co-lines li")).toHaveCount(2);
  await expect(page.locator(".co-total")).toContainText("395.00");
});

test("correcting the total requires reconfirming exact payment", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.locator(".sell").click();
  await page.locator(".co-variety").first().click();
  await page.getByRole("button", { name: "Set quantity to 2" }).click();
  await page.getByText("Exact amount").click();
  const cash = page.locator("#co-cash");
  await expect(cash).toHaveValue("120.00");
  await page.getByLabel("Decrease quantity").click();
  await page.screenshot({
    animations: "disabled",
    path: test.info().outputPath("exact.png"),
  });
  await expect(cash).toHaveValue("", { timeout: 1000 });
  await expect(page.locator(".co-complete")).toBeDisabled();
  await page.getByText("Exact amount").click();
  await expect(cash).toHaveValue("60.00");
  await expect(page.locator(".co-change")).toContainText("₱0.00");
  await cash.fill("500");
  await page.getByRole("button", { name: "Set quantity to 2" }).click();
  await expect(cash).toHaveValue("500");
  await expect(page.locator(".co-change")).toContainText("380.00");
});

test("stock entries reject exponential notation on both forms", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("nav").getByText("Stock").click();
  const modal = page.getByRole("dialog");
  for (const name of ["Add Stock", "Remove Stock"]) {
    await page.locator(".stock").first().getByText(name).click();
    if (name === "Remove Stock")
      await modal.getByLabel("Reason").fill("Damaged sack");
    const qty = modal.getByLabel("Quantity");
    const save = modal.locator("button[type=submit]");
    await qty.fill("1.25");
    await expect(save).toBeEnabled();
    await qty.fill("1e2");
    await page.screenshot({
      animations: "disabled",
      path: test.info().outputPath(name + ".png"),
    });
    await expect(save).toBeDisabled({ timeout: 1000 });
    await expect(modal.getByRole("alert")).toBeVisible();
    await modal.getByRole("button", { name: "Close" }).click();
  }
});
