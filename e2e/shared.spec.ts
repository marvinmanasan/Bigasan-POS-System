import { expect, test, type Page } from "@playwright/test";

const password = "bigas-at-kanin";
const account = () => `owner-${Date.now()}-${Math.random()}@example.com`;

async function openSettings(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
}
async function fillAccount(page: Page, email: string, button: string) {
  const sharing = page.locator(".sharing");
  await sharing.getByRole("button", { name: button }).click();
  await sharing.getByLabel("Email").fill(email);
  await sharing.getByLabel("Password").fill(password);
  await sharing.getByRole("button", { name: button }).click();
}
async function sell(page: Page, kilos: number) {
  await page.locator("nav").getByText("Sell Rice").click();
  await page.locator(".co-variety").first().click();
  await page.locator("#co-quantity").fill(String(kilos));
  await page.getByText("Exact amount").click();
  await page.getByRole("button", { name: "Complete Sale" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByText("Back", { exact: true }).click();
}

test("the phone and the computer sell from one shop, also without internet", async ({
  page,
  browser,
  baseURL,
}) => {
  const email = account();
  await openSettings(page);
  await fillAccount(page, email, "Create Account");
  await page.getByRole("button", { name: "Share This Shop" }).click();
  await expect(
    page.getByText("This device now shares your shop"),
  ).toBeVisible();
  await expect(page.locator(".columns")).toContainText("100 kg");

  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  const phone = await context.newPage();
  await openSettings(phone);
  await fillAccount(phone, email, "Sign In");
  await phone.getByRole("button", { name: "Open My Shop" }).click();
  await expect(phone.locator(".status")).toContainText("Saved");

  await sell(phone, 10);
  await expect(page.locator(".columns")).toContainText("90 kg");
  await sell(page, 5);
  await expect(phone.locator(".columns")).toContainText("85 kg");

  // Both devices lose the internet and sell more than there is.
  await phone.context().setOffline(true);
  await page.context().setOffline(true);
  await sell(phone, 50);
  await sell(page, 60);
  await expect(phone.locator(".columns")).toContainText("35 kg");
  await expect(page.locator(".columns")).toContainText("25 kg");
  await phone.context().setOffline(false);
  await page.context().setOffline(false);
  for (const device of [phone, page])
    await expect(device.locator(".notices")).toContainText(
      "Dinorado is 25 kg below zero",
    );
  await phone
    .locator(".notices")
    .getByRole("button", { name: "Add Stock" })
    .click();
  await phone.getByLabel("Quantity").fill("40");
  await phone
    .getByRole("dialog")
    .getByRole("button", { name: "Add Stock", exact: true })
    .click();
  await expect(page.locator(".columns")).toContainText("15 kg");
  await expect(page.locator(".notices")).toHaveCount(0);

  // The shared records are still there after both reopen.
  await page.reload();
  await expect(page.locator(".columns")).toContainText("15 kg");
  await context.close();
});

test("a sale from the phone does not disturb an open order", async ({
  page,
  browser,
  baseURL,
}) => {
  const email = account();
  await openSettings(page);
  await fillAccount(page, email, "Create Account");
  await page.getByRole("button", { name: "Share This Shop" }).click();
  await expect(
    page.getByText("This device now shares your shop"),
  ).toBeVisible();
  const context = await browser.newContext({ baseURL });
  const phone = await context.newPage();
  await openSettings(phone);
  await fillAccount(phone, email, "Sign In");
  await phone.getByRole("button", { name: "Open My Shop" }).click();

  await page.locator("nav").getByText("Sell Rice").click();
  await page.locator(".co-variety").first().click();
  await page.locator("#co-quantity").fill("3");
  await sell(phone, 10);
  await expect(page.locator(".co-variety").first()).toContainText("90 kg");
  await expect(page.locator("#co-quantity")).toHaveValue("3");
  await page.getByText("Exact amount").click();
  await page.getByRole("button", { name: "Complete Sale" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(phone.locator(".columns")).toContainText("87 kg");
  await context.close();
});

test("explains a wrong password and can stop sharing", async ({ page }) => {
  const email = account();
  await openSettings(page);
  await fillAccount(page, email, "Sign In");
  await expect(page.getByRole("alert")).toContainText(
    "The email or password is wrong.",
  );
  await page.locator(".sharing").getByText("Go Back").click();
  await fillAccount(page, email, "Create Account");
  await page.getByRole("button", { name: "Share This Shop" }).click();
  await expect(
    page.getByText("This device now shares your shop"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.locator(".sharing")).toContainText(email);
  await page.getByText("Stop Sharing on This Device").click();
  await page.getByText("Yes, Stop Sharing").click();
  await expect(page.getByText("Sharing stopped")).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.locator(".sharing").getByRole("button", { name: "Create Account" }),
  ).toBeVisible();
});
