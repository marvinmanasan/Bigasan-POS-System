import { mkdtemp, readdir, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  _electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from "@playwright/test";
import { sellingDay, setUpShop, showsTheDay, startsEmpty } from "./journey.ts";

// Needs a build first: npm run build:app
const password = "bigas at kanin";
const running: ElectronApplication[] = [];
const folders: string[] = [];

async function newComputer() {
  const folder = await mkdtemp(join(tmpdir(), "bigasan-"));
  folders.push(folder);
  return folder;
}
/** Waits for the app to write its backup file, which it does by itself. */
async function savedBackup(folder: string, after = 0) {
  const backups = join(folder, "Bigasan POS Backups");
  let found = "";
  await expect(async () => {
    const [name] = (await readdir(backups)).filter((file) =>
      file.endsWith(".bigasan"),
    );
    expect(name).toBeTruthy();
    found = join(backups, name);
    expect((await stat(found)).mtimeMs).toBeGreaterThanOrEqual(after);
  }).toPass({ timeout: 15_000 });
  return found;
}
async function start(folder: string) {
  const app = await _electron.launch({
    cwd: join(import.meta.dirname, ".."),
    args: [".", `--user-data-dir=${join(folder, "data")}`],
  });
  running.push(app);
  // Tests must not write into the real Documents folder.
  await app.evaluate(({ app }, documents) => {
    app.setPath("documents", documents);
  }, folder);
  return { app, page: await app.firstWindow() };
}
async function setUp(page: Page) {
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Repeat password").fill(password);
  await page.getByRole("button", { name: "Next" }).click();
  const code = (await page.getByTestId("recovery-code").innerText()).trim();
  await page.getByLabel(/last 5 characters/).fill(code.slice(-5));
  await page.getByRole("button", { name: "I Wrote It Down" }).click();
  await expect(page.locator(".stats")).toContainText("Sales Today");
  return code;
}
async function unlock(page: Page, text = password) {
  await page.getByLabel("Password").fill(text);
  await page.getByRole("button", { name: "Unlock" }).click();
}
async function addCustomer(page: Page, name: string) {
  await page.locator("nav").getByText("Credit").click();
  await page.getByRole("button", { name: "Add Customer" }).click();
  await page.getByRole("dialog").getByLabel(/name/i).first().fill(name);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /save|add/i })
    .last()
    .click();
  await expect(page.getByText("Customer saved")).toBeVisible();
}
const settings = (page: Page) =>
  page.getByRole("button", { name: "Settings", exact: true }).click();
/** Every file the app wrote, as someone with the disk would see it. */
async function everyByte(folder: string) {
  const names = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = await Promise.all(
    names
      .filter((entry) => entry.isFile())
      .map((entry) =>
        readFile(join(entry.parentPath, entry.name)).catch(() =>
          Buffer.alloc(0),
        ),
      ),
  );
  return Buffer.concat(files);
}

test.afterEach(async () => {
  for (const app of running.splice(0)) await app.close().catch(() => {});
  for (const folder of folders.splice(0))
    await rm(folder, { recursive: true, force: true }).catch(() => {});
});

test("locks the records, and a copied disk shows nothing", async () => {
  const folder = await newComputer();
  let { app, page } = await start(folder);
  const code = await setUp(page);
  await setUpShop(page);
  await addCustomer(page, "Zenaida Quimbo");
  await settings(page);
  await expect(page.getByText(/One encrypted file per day/)).toBeVisible();
  await savedBackup(folder);
  await app.close();

  const disk = await everyByte(folder);
  expect(disk.length).toBeGreaterThan(1000);
  for (const secret of ["Zenaida Quimbo", "Dinorado", password, code]) {
    expect(disk.includes(Buffer.from(secret))).toBe(false);
    expect(disk.includes(Buffer.from(secret, "utf16le"))).toBe(false);
  }
  const saved = await readdir(join(folder, "Bigasan POS Backups"));
  expect(saved).toEqual([
    expect.stringMatching(/^Bigasan-\d{4}-\d{2}-\d{2}\.bigasan$/),
  ]);

  ({ app, page } = await start(folder));
  await expect(page.getByText("Your shop is locked")).toBeVisible();
  await expect(page.locator("nav")).toHaveCount(0);
  await unlock(page, "wrong password");
  await expect(page.getByRole("alert")).toContainText("Wrong password");
  await unlock(page);
  await page.locator("nav").getByText("Credit").click();
  await expect(page.getByText("Zenaida Quimbo")).toBeVisible();
});

test("a new shop starts empty, sells for a day and can be erased", async () => {
  const folder = await newComputer();
  let { app, page } = await start(folder);
  await setUp(page);
  await startsEmpty(page);
  await setUpShop(page);
  await sellingDay(page);
  await showsTheDay(page);
  await app.close();

  ({ app, page } = await start(folder));
  await unlock(page);
  await showsTheDay(page);
  await settings(page);
  await page.getByRole("button", { name: "Erase All Records" }).click();
  await page.getByRole("button", { name: "Yes, Erase" }).click();
  await expect(page.getByText("All records erased")).toBeVisible();
  await startsEmpty(page);
});

test("slows down guessing, also after a restart", async () => {
  const folder = await newComputer();
  let { app, page } = await start(folder);
  await setUp(page);
  await page.reload();
  for (let i = 0; i < 5; i++) {
    await unlock(page, "wrong password " + i);
    await expect(page.getByRole("alert")).toBeVisible();
  }
  await expect(page.getByRole("alert")).toContainText("Too many wrong tries");
  await page.getByLabel("Password").fill(password);
  await expect(page.getByRole("button", { name: "Unlock" })).toBeDisabled();
  await app.close();
  ({ app, page } = await start(folder));
  await expect(page.getByRole("alert")).toContainText("Too many wrong tries");
});

test("the recovery code opens the app and a backup on a new computer", async () => {
  const folder = await newComputer();
  const { page } = await start(folder);
  const code = await setUp(page);
  await addCustomer(page, "Zenaida Quimbo");
  // Lock Now, then forget the password.
  await settings(page);
  await page.getByRole("button", { name: "Lock Now" }).click();
  await page.getByText("Forgot the password?").click();
  await page.getByLabel("Recovery code").fill(code.toLowerCase());
  await page.getByLabel("New password").fill("palay at bigas");
  await page.getByLabel("Repeat password").fill("palay at bigas");
  const reopened = Date.now();
  await page.getByRole("button", { name: "Set New Password" }).click();
  await settings(page);
  await expect(page.getByText(/One encrypted file per day/)).toBeVisible();

  // The file saved after the unlock holds the customer.
  const file = await savedBackup(folder, reopened);
  const other = await start(await newComputer());
  await setUp(other.page);
  await settings(other.page);
  await other.page.locator('input[type="file"]').setInputFiles(file);
  await other.page.getByLabel("Recovery code").fill(code);
  await other.page.getByRole("button", { name: "Next" }).click();
  await other.page.getByRole("button", { name: "Replace Records" }).click();
  // The app opens Home by itself once the records are saved.
  await expect(other.page.getByText("Backup file loaded")).toBeVisible();
  await other.page.locator("nav").getByText("Credit").click();
  await expect(other.page.getByText("Zenaida Quimbo")).toBeVisible();
});

test("the page cannot reach the computer or other sites", async () => {
  const { app, page } = await start(await newComputer());
  await setUp(page);
  const found = await page.evaluate(async () => ({
    node: typeof (window as { require?: unknown }).require,
    process: typeof (window as { process?: unknown }).process,
    fetched: await fetch("https://example.com").then(
      () => "yes",
      () => "blocked",
    ),
    outside: await fetch("app://shop/..%2fpackage.json").then((r) => r.status),
    badBackup: await (
      window as unknown as {
        bigasan: { saveBackup: (day: string, text: string) => Promise<void> };
      }
    ).bigasan
      .saveBackup("../../evil", "x")
      .then(
        () => "saved",
        () => "refused",
      ),
    opened: window.open("https://example.com") === null,
  }));
  expect(found).toEqual({
    node: "undefined",
    process: "undefined",
    fetched: "blocked",
    outside: 404,
    badBackup: "refused",
    opened: true,
  });
  await page.evaluate(() => {
    location.href = "https://example.com";
  });
  await page.waitForTimeout(500);
  expect(page.url()).toBe("app://shop/");
  expect(app.windows()).toHaveLength(1);
});

test("two computers share one encrypted shop", async () => {
  const email = `owner-${Date.now()}@example.com`;
  const first = await start(await newComputer());
  const code = await setUp(first.page);
  await setUpShop(first.page);
  await sellingDay(first.page);
  const second = await start(await newComputer());
  await setUp(second.page);
  const account = async (page: Page, button: string) => {
    await settings(page);
    const sharing = page.locator(".sharing");
    await sharing.getByRole("button", { name: button }).click();
    await sharing.getByLabel("Email").fill(email);
    await sharing.getByLabel("Password").fill("bigas-at-kanin");
    await sharing.getByRole("button", { name: button }).click();
  };
  await account(first.page, "Create Account");
  await first.page.getByRole("button", { name: "Share This Shop" }).click();
  await expect(
    first.page.getByText("This device now shares your shop"),
  ).toBeVisible();
  await second.page
    .getByRole("button", { name: "Use the shop of my other device" })
    .click();
  await expect(second.page.locator(".sharing")).toBeInViewport();
  await account(second.page, "Sign In");
  const sharing = second.page.locator(".sharing");
  await sharing.getByLabel("Recovery code").fill(code);
  await sharing.getByRole("button", { name: "Next" }).click();
  await second.page.getByRole("button", { name: "Open My Shop" }).click();
  await expect(
    second.page.getByText("This device now shares your shop"),
  ).toBeVisible();
  await showsTheDay(second.page);
  await addCustomer(first.page, "Zenaida Quimbo");
  await second.page.locator("nav").getByText("Credit").click();
  await expect(second.page.getByText("Zenaida Quimbo")).toBeVisible();
  // The sign-in survives a lock.
  await second.page.reload();
  await unlock(second.page);
  await addCustomer(second.page, "Berting Salonga");
  await expect(first.page.getByText("Berting Salonga")).toBeVisible();
});
