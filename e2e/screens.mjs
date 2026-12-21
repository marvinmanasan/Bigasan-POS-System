import { chromium } from "playwright";
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto("http://localhost:4173");
  await p.getByText("Store Overview").waitFor({ timeout: 6000 });
  await p.evaluate(() => document.fonts.ready);
  await p
    .getByText(/All saved|Cloud not set up|Will retry/)
    .waitFor({ timeout: 20000 });
  console.log(await p.locator(".status").innerText());
  async function capture(name) {
    for (const [width, height] of [
      [1366, 768],
      [390, 844],
      [360, 800],
      [1920, 1080],
      [1024, 768],
    ]) {
      await p.setViewportSize({ width, height });
      await p.mouse.move(1, 1);
      await p.evaluate(() => window.scrollTo(0, 0));
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (overflow > 0)
        throw Error(name + " overflow " + overflow + " at " + width);
      if ([1366, 390].includes(width))
        await p.screenshot({
          path: "docs/screens/" + name + "-" + width + ".png",
          fullPage: width > 500,
          animations: "disabled",
        });
    }
  }
  await capture("home");
  for (const name of [
    "Stock",
    "Credit",
    "Sales History",
    "Settings",
    "Sell Rice",
  ]) {
    await p
      .locator("nav")
      .getByText(name, { exact: true })
      .first()
      .click({ timeout: 3000 })
      .catch(() => p.locator("nav").getByRole("button", { name }).click());
    if (name === "Sell Rice") {
      await p.locator(".co-variety").first().click();
      await p.getByText("Gantang", { exact: true }).click();
      await p.locator("#co-quantity").fill("2");
      await p.locator("#co-cash").fill("500");
    }
    await capture(name.toLowerCase().replace(" ", "-"));
    if (name === "Sell Rice") {
      await p.setViewportSize({ width: 390, height: 844 });
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await p.screenshot({ path: "docs/screens/payment-390.png" });
    }
  }
} finally {
  await browser.close();
}
