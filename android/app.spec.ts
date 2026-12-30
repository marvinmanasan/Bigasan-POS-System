import { _android, expect, test, type Page } from "@playwright/test";
import {
  sellingDay,
  setUpShop,
  showsTheDay,
  startsEmpty,
} from "../desktop/journey.ts";

// Runs the real Android app on a connected phone or emulator. It needs the
// debug build, because a release build does not let tests look inside.
const id = "ph.bigasan.pos";
const password = "bigas at kanin";

test("locks the records on the phone and saves a backup", async () => {
  const [phone] = await _android.devices();
  const shell = async (command: string) =>
    (await phone.shell(command)).toString();
  await shell(`pm clear ${id}`);
  await shell("rm -rf '/sdcard/Download/Bigasan POS Backups'");
  const start = async (): Promise<Page> => {
    await shell(`am force-stop ${id}`);
    await shell(`am start -n ${id}/.MainActivity`);
    return (await phone.webView({ pkg: id })).page();
  };
  let page = await start();
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Repeat password").fill(password);
  await page.getByRole("button", { name: "Next" }).click();
  const code = (await page.getByTestId("recovery-code").innerText()).trim();
  await page.getByLabel(/last 5 characters/).fill(code.slice(-5));
  await page.getByRole("button", { name: "I Wrote It Down" }).click();
  await expect(page.locator(".stats")).toContainText("Sales Today");
  await startsEmpty(page);
  await phone.screenshot({ path: "test-results/phone-new.png" });
  await setUpShop(page);
  await sellingDay(page);
  await showsTheDay(page);
  // The page stays below the status bar and above the buttons of the phone.
  await phone.screenshot({ path: "test-results/phone-home.png" });

  await page.locator("nav").getByText("Credit").click();
  await page.getByRole("button", { name: "Add Customer" }).click();
  await page
    .getByRole("dialog")
    .getByLabel(/name/i)
    .first()
    .fill("Zenaida Quimbo");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /save|add/i })
    .last()
    .click();
  await expect(page.getByText("Customer saved")).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByText(/One encrypted file per day/)).toBeVisible();
  expect(await shell("ls '/sdcard/Download/Bigasan POS Backups'")).toMatch(
    /^Bigasan-\d{4}-\d{2}-\d{2}\.bigasan\s*$/,
  );

  // Save a file with the file screen of the phone.
  await page.getByRole("button", { name: "Save Backup File" }).click();
  // The slash matters: /sdcard is a link, and find does not follow it without.
  const find = "find /sdcard/ -name 'bigasan-backup-*' -size +1k 2>/dev/null";
  let screen = "";
  await expect
    .poll(
      async () => {
        const saved = await shell(`${find}; true`);
        if (saved) return saved;
        await shell("uiautomator dump /sdcard/screen.xml");
        screen = await shell("cat /sdcard/screen.xml");
        // The button stays off until the phone has opened the folder.
        const button = screen.match(
          /text="save"[^>]*enabled="true"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/i,
        );
        if (button) {
          const [left, top, right, bottom] = button.slice(1).map(Number);
          await shell(`input tap ${(left + right) / 2} ${(top + bottom) / 2}`);
        }
        return "";
      },
      { timeout: 60_000, intervals: [2000] },
    )
    .toContain("bigasan-backup-")
    .catch((error: Error) => {
      const words = screen.match(/(text|content-desc)="[^"]+"/g)?.join(" ");
      throw new Error(`${error.message}\nOn the screen: ${words}`);
    });

  // Nothing readable in the private files of the app.
  for (const word of ["Zenaida", "Dinorado", password, code])
    expect(await shell(`run-as ${id} grep -rlF '${word}' . ; true`)).toBe("");

  page = await start();
  await expect(page.getByText("Your shop is locked")).toBeVisible();
  await phone.screenshot({ path: "test-results/phone-locked.png" });
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Unlock" }).click();
  await showsTheDay(page);
  await page.locator("nav").getByText("Credit").click();
  await expect(page.getByText("Zenaida Quimbo")).toBeVisible();
});
