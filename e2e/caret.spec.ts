import { expect, test } from "@playwright/test";

test("Add Another Rice focuses the first available variety", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("nav").getByText("Sell Rice").click();
  await page.getByRole("button", { name: /Dinorado/ }).click();
  await page.locator("#co-quantity").fill("100");
  await page.getByRole("button", { name: "Exact amount" }).click();
  await page.getByRole("button", { name: "Complete Sale" }).click();
  await page.getByRole("button", { name: "New Sale" }).click();

  const soldOut = page.getByRole("button", { name: /Dinorado/ });
  const available = page
    .getByRole("group", { name: "Rice variety" })
    .getByRole("button", { name: /Sinandomeng/ });
  await expect(soldOut).toBeDisabled();
  await available.click();
  await page.locator("#co-quantity").fill("1");
  const add = page.getByRole("button", { name: "Add Another Rice" });
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(available).toBeFocused();
});

test("the keypad edits at the caret and replaces selections in both fields", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("nav").getByText("Sell Rice").click();
  await page.getByRole("button", { name: /Dinorado/ }).click();
  await page.getByRole("button", { name: "Show Keypad" }).click();

  const quantity = page.locator("#co-quantity");
  const keypad = page.getByRole("region", { name: "Quantity keypad" });
  await quantity.fill("12.5");
  await quantity.evaluate((input: HTMLInputElement) =>
    input.setSelectionRange(1, 2),
  );
  await keypad.getByRole("button", { name: "4", exact: true }).click();
  await expect(quantity).toHaveValue("14.5");
  await keypad.getByRole("button", { name: "Backspace" }).click();
  await expect(quantity).toHaveValue("1.5");
  await keypad.getByRole("button", { name: "Done" }).click();

  const cash = page.locator("#co-cash");
  const cashKeypad = page.getByRole("region", { name: "Cash received keypad" });
  await cash.fill("500.00");
  await cash.evaluate((input: HTMLInputElement) =>
    input.setSelectionRange(1, 3),
  );
  await cashKeypad.getByRole("button", { name: "Backspace" }).click();
  await expect(cash).toHaveValue("5.00");
  await cashKeypad.getByRole("button", { name: "2", exact: true }).click();
  await cashKeypad.getByRole("button", { name: "0", exact: true }).click();
  await expect(cash).toHaveValue("520.00");
  await expect(page.locator(".co-change")).toContainText("430.00");
});
