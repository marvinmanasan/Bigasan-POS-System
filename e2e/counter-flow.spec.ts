import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await expect(page.locator(".sell")).toBeVisible();
});

test("keyboard sale stays on Sell Rice and the receipt offers only Undo", async ({
  page,
}) => {
  await page.locator(".sell").click();
  await page.keyboard.press("1");
  await expect(page.locator(".co-variety").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Set quantity to 2" }).click();
  await page.getByRole("button", { name: "Set quantity to 2" }).click();
  await expect(page.locator("#co-quantity")).toHaveValue("2");
  await expect(page.locator(".co-blocker")).toHaveText(
    "Enter the cash received.",
  );
  await page.locator("#co-cash").fill("500");
  await page.keyboard.press("Enter");
  const receipt = page.getByRole("dialog", { name: "Sale Receipt" });
  await expect(receipt).toContainText("Sale saved");
  await expect(
    receipt.getByRole("button", { name: /Undo Sale/ }),
  ).toBeVisible();
  await expect(
    receipt.getByRole("button", { name: "Cancel Sale" }),
  ).toHaveCount(0);
  await expect(page.locator(".toast")).toHaveCount(0);
  await receipt.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".co-page")).toBeVisible();
  await expect(page.locator("#co-quantity")).toHaveValue("");
});

test("Filipino nav names each screen once", async ({ page }) => {
  await page.locator("nav").getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Filipino", exact: true }).click();
  const nav = page.locator("nav");
  await expect(nav).toContainText("Mga Benta");
  await expect(nav).not.toContainText("Benta Benta");
  await nav.getByRole("button", { name: "Magbenta" }).click();
  await expect(page.locator(".co-empty")).toHaveText(
    "Pumili ng bigas para makita ang kabuuan.",
  );
  await page.locator("nav").getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "English", exact: true }).click();
});
