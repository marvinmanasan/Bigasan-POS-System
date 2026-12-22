import { test, expect } from "@playwright/test";

// The saved offline copy would answer in place of the blocked network.
test.use({ serviceWorkers: "block" });

const reports = /\/assets\/Reports-.*\.js$/;

test("the other screens load by themselves after the first one", async ({
  page,
}) => {
  const loaded = page.waitForResponse(reports);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Store Overview" }),
  ).toBeVisible();
  expect((await loaded).ok()).toBe(true);
});

test("a screen that cannot load says so, and Reload fixes it", async ({
  page,
}) => {
  await page.route(reports, (route) => route.abort());
  await page.goto("/");
  const nav = page.locator("nav");
  await nav.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "This screen could not open. Reload the app to continue.",
  );
  // The rest of the app keeps working.
  await nav.getByRole("button", { name: "Sell Rice", exact: true }).click();
  await expect(page.locator(".co-variety").first()).toBeVisible();

  await nav.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.unroute(reports);
  await page.getByRole("button", { name: "Reload", exact: true }).click();
  await nav.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Reports", exact: true }),
  ).toBeVisible();
});

test("a form that loads late still names its dialog", async ({ page }) => {
  await page.route(/\/assets\/Forms-.*\.js$/, async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: /^Add stock to/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText("Opening…");
  await expect(page.getByRole("dialog", { name: /Stock/ })).toBeVisible();
});
