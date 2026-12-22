import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".sell")).toBeVisible();
  await page.locator("nav").getByRole("button", { name: "History" }).click();
});

test("groups sales by day and looks in all sales when today has none", async ({
  page,
}) => {
  await expect(page.locator(".history-day")).toHaveCount(1);
  await expect(page.locator(".history-day h2")).toContainText("Today");
  await button(page, "Last 7 Days").click();
  await expect(page.locator(".history-day h2").nth(1)).toContainText(
    "Yesterday",
  );
  await button(page, "Today").click();
  await page.getByLabel("Search sales").fill("Mang Tony");
  await expect(page.getByText("No sales match")).toBeVisible();
  await button(page, "Look in All Sales").click();
  await expect(page.locator(".sale-row").first()).toContainText("Mang Tony");
  await button(page, "Clear filters").click();
  await expect(page.locator(".sale-row")).toHaveCount(30);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

test("an old receipt offers print, the credit account and a clear cancel", async ({
  page,
}) => {
  await page.locator(".sale-row", { hasText: "Ate Liza" }).click();
  const receipt = page.getByRole("dialog");
  await expect(receipt.getByText("New Sale")).toHaveCount(0);
  await expect(button(page, "Print")).toBeVisible();
  await button(page, "See credit of Ate Liza").click();
  await expect(page.getByRole("dialog")).toContainText("Payment History");
  await button(page, "Close").click();

  await page.locator(".sale-row", { hasText: "Sinandomeng" }).click();
  await expect(receipt).toContainText("return the rice to stock");
  await button(page, "Cancel Sale").click();
  await button(page, "Yes, Cancel Sale").click();
  await expect(page.locator(".sale-row.off")).toContainText("Cancelled");
  await expect(page.getByText(/^3 receipts · 1 cancelled/)).toBeVisible();
  await page.locator(".sale-row.off").click();
  await expect(page.getByRole("dialog")).toContainText("went back to stock");
  await expect(button(page, "Cancel Sale")).toHaveCount(0);
});
