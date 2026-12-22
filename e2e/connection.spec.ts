import { test, expect } from "@playwright/test";
test("losing the connection right after opening keeps every screen", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.locator(".stats").waitFor();
  await context.setOffline(true);
  for (const name of ["Stock", "Credit", "Reports", "Settings"]) {
    await page
      .locator("nav")
      .getByRole("button", { name, exact: true })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({
      timeout: 3000,
    });
  }
});
