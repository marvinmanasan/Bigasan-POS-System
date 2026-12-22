import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.locator(".sell").click();
  await page.locator(".co-variety").first().click();
});
test("invalid quantity paste never leaves a previous sale payable", async ({
  page,
}) => {
  const qty = page.locator("#co-quantity");
  await qty.fill("2");
  await page.locator("#co-cash").fill("500");
  const submit = page.getByRole("button", { name: "Complete Sale" });
  await expect(submit).toBeEnabled();
  await qty.fill("2,5");
  await expect(submit).toBeDisabled({ timeout: 1000 });
  await expect(page.getByRole("alert")).toBeVisible();
});
test("a leading decimal point remains editable when using a shortcut", async ({
  page,
}) => {
  const qty = page.locator("#co-quantity");
  await qty.fill(".");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await qty.pressSequentially("25");
  await expect(page.locator(".co-summary")).toContainText("0.25 kg");
  await page.getByRole("button", { name: "Set quantity to 0.25" }).click();
  await expect(qty).toHaveValue("0.25");
  await qty.fill(".");
  await page.getByRole("button", { name: "Set quantity to 5" }).click();
  await expect(qty).toHaveValue("5", { timeout: 1000 });
});
test("showing the pad reveals the keys on a phone without extra scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("Show Keypad").click();
  await expect(page.locator(".co-keypad-clear")).toBeInViewport({
    ratio: 1,
    timeout: 1500,
  });
  const area = await page.locator(".co-keypad").boundingBox();
  expect(area!.y + area!.height).toBeLessThanOrEqual(
    (await page.locator(".co-mobile-pay").boundingBox())!.y,
  );
});

test("one remembered keypad switches fields and supports decimal, backspace, clear, done and exact cash", async ({
  page,
}) => {
  const qty = page.locator("#co-quantity");
  const cash = page.locator("#co-cash");
  const pad = page.locator(".co-keypad");
  const key = (name: string) => pad.getByRole("button", { name, exact: true });
  await expect(qty).toHaveValue("");
  await page.getByRole("button", { name: "Set quantity to 5" }).click();
  await page.getByRole("button", { name: "Set quantity to 2" }).click();
  await page.getByLabel("Decrease quantity").click();
  await expect(qty).toHaveValue("1");
  await qty.fill("6.5");
  await page.getByRole("button", { name: "Set quantity to 5" }).click();
  await expect(qty).toHaveValue("5");
  await page.getByText("Show Keypad").click();
  await expect(qty).toHaveAttribute("inputmode", "none");
  await key("Clear").click();
  for (const n of ["2", "Decimal point", "5", "6", "Backspace"])
    await key(n).click();
  await expect(qty).toHaveValue("2.5");
  await cash.click();
  await expect(pad).toHaveCount(1);
  await expect(pad).toHaveAccessibleName("Cash received keypad");
  const pos = await key("5").boundingBox();
  await key("5").click();
  await expect(page.locator(".co-summary")).toContainText("145.00");
  expect((await key("5").boundingBox())!.y).toBeCloseTo(pos!.y, 0);
  await key("0").click();
  await key("0").click();
  await expect(cash).toHaveValue("500");
  await expect(qty).toHaveValue("2.5");
  await expect(page.locator(".co-change")).toContainText("350.00");
  await key("Done").click();
  await expect(pad).toHaveCount(0);
  await page.getByText("Exact amount").click();
  await page.getByRole("button", { name: "Complete Sale" }).click();
  await page.getByRole("button", { name: "New Sale" }).click();
  await qty.click();
  await expect(pad).toBeVisible();
  await page.getByText("Hide Keypad").click();
  await expect(qty).toHaveAttribute("inputmode", "decimal");
  await page.reload();
  await page.locator(".sell").click();
  await expect(page.getByText("Show Keypad")).toBeVisible();
});
