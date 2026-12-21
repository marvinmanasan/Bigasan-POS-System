import { test, expect } from "@playwright/test";

test("find rice, rename it and check original activity names offline", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).hostname.endsWith(".supabase.co"))
      requests.push(request.method());
  });
  await page.goto("/");
  await expect(page.locator(".status")).toContainText("Saved on this device");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("nav").getByText("Stock").click();
  await context.setOffline(true);
  const search = page.getByRole("searchbox", { name: "Find rice" });
  await search.fill("No such rice");
  await expect(page.getByText(/No matching rice/)).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.locator(".stock")).toHaveCount(5);
  await search.fill("  DINor  ");
  await expect(page.locator(".stock")).toHaveCount(1);
  await page.getByRole("button", { name: "Edit Dinorado" }).click();
  await page.getByLabel("Rice name").fill("Dinorado Gold");
  await page.getByText("Save Changes").click();
  await page.locator(".stock").getByText("Add Stock").click();
  await page.getByLabel("Quantity").fill("1");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add Stock" })
    .click();
  await page.getByText("Activity", { exact: true }).click();
  await search.fill("gold");
  await expect(page.locator(".row strong").first()).toHaveText("Dinorado Gold");
  await expect(
    page
      .locator(".row strong")
      .filter({ hasText: /^Dinorado$/ })
      .first(),
  ).toBeVisible();
  await page.getByText("Archived", { exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(page.getByText(/No archived varieties/)).toBeVisible();
  expect(requests).toEqual([]);
});
