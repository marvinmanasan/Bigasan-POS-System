import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const panel = (page: Page, name: string) =>
  page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await page
    .locator("nav")
    .getByRole("button", { name: "Reports", exact: true })
    .click();
});

test("each chart says its finding in words and answers a tap", async ({
  page,
}) => {
  const daily = panel(page, "Daily Sales");
  await expect(daily.locator(".finding")).toContainText(/^Best day: \w+day, /);
  await expect(daily.locator(".chart-col")).toHaveCount(7);
  await expect(daily.locator(".chart-col").last()).toContainText("₱695");
  await expect(daily.locator(".chart-col").last()).toContainText("Today");
  await expect(daily.locator(".totals")).toContainText("The 7 days before");
  await expect(daily.locator(".totals")).toContainText(/You sold more by₱\d/);
  await button(page, "30 Days").click();
  await expect(daily.locator(".chart-col")).toHaveCount(6);
  await expect(daily).toContainText("Each bar adds up 5 days.");
  await button(page, "Today").click();
  await expect(panel(page, "Last 7 Days").locator(".totals")).toContainText(
    "Yesterday, up to this time",
  );
  await button(page, "7 Days").click();

  const paid = panel(page, "How Customers Paid");
  await expect(paid.locator(".donut-center")).toContainText("Cash");
  await paid.getByRole("button", { name: /^GCash/ }).click();
  await expect(paid.locator(".donut-center")).toContainText("GCash");

  await expect(panel(page, "Where the Money Went")).toContainText(
    /From every ₱100 you sell, you keep ₱\d/,
  );

  const best = panel(page, "Best Sellers");
  await expect(best).toContainText("brings in the most sales");
  await best.getByRole("button", { name: "Profit" }).click();
  await expect(best).toContainText("earns you the most");

  const busy = panel(page, "Busy Times");
  await expect(busy.locator(".finding")).toContainText(
    /Busiest: (Saturday|Sunday), /,
  );
  await busy.getByRole("button", { name: /^Monday, 6–9 AM/ }).click();
  await expect(busy.locator(".chart-note")).toContainText(
    /^Monday, 6–9 AM: \d+ sales in the last 4 weeks/,
  );

  const stock = panel(page, "How Long Stock Lasts");
  await expect(stock).toContainText("Sinandomeng runs out first");
  await expect(stock).toContainText("Order now");
});

test("the charts fit a phone in both languages", async ({ page }) => {
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    for (const range of ["Today", "7 Days", "30 Days", "This Month"]) {
      await button(page, range).click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
    }
  }
  await page.evaluate(() =>
    localStorage.setItem("bigasan-pos.language", "fil"),
  );
  await page.reload();
  await page.locator("nav").getByRole("button", { name: "Ulat" }).click();
  await expect(page.getByText("Unang mauubos ang Sinandomeng")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

test("a new shop is told when its charts will show", async ({ page }) => {
  await page
    .locator("nav")
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await button(page, "Start Setup").click();
  await page
    .getByRole("dialog")
    .getByLabel("Store name")
    .fill("Bigasan ni Ana");
  await button(page, "Start With My Shop").click();
  await page
    .locator("nav")
    .getByRole("button", { name: "Reports", exact: true })
    .click();
  await expect(page.getByText("Shows after two weeks of sales.")).toHaveCount(
    2,
  );
  await expect(page.getByText("No sales in this range.").first()).toBeVisible();
});
