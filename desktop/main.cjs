// The Windows app. It shows the built page in its own window, keeps a secret
// that Windows guards, and writes the daily backup files. The page itself has
// no access to the computer beyond the few requests at the end of this file.
const {
  app,
  BrowserWindow,
  Menu,
  ipcMain,
  powerMonitor,
  protocol,
  safeStorage,
  session,
  shell,
} = require("electron");
const { randomBytes } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
// Node loads these on first use. When that happened during the first page load,
// it sometimes failed and the window stayed empty. So load them now.
const { performance } = require("node:perf_hooks");
const { Request, Response } = globalThis;
if (!performance || !Request || !Response) app.exit(1);

const home = "app://shop/";
const pages = path.join(__dirname, "..", "dist-app");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
const debugging = ["remote-debugging-port", "remote-debugging-pipe"];

// No other program may attach to the window of the installed app.
if (
  app.isPackaged &&
  debugging.some((name) => app.commandLine.hasSwitch(name))
) {
  app.exit(1);
}
// Two copies would write to the same records.
if (!app.requestSingleInstanceLock()) app.exit(0);
app.enableSandbox();
// The app downloads nothing by itself.
app.commandLine.appendSwitch("disable-component-update");
protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);

/** @type {BrowserWindow | undefined} */
let window;

async function serve(request) {
  const url = new URL(request.url);
  const name = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  const file = path.join(pages, path.normalize(decodeURIComponent(name)));
  const type = types[path.extname(file)];
  if (url.host !== "shop" || !file.startsWith(pages + path.sep) || !type)
    return new Response("Not found", { status: 404 });
  try {
    return new Response(await fs.readFile(file), {
      headers: {
        "Content-Type": type,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

/** Writes a whole file or nothing, also when the power fails. */
async function writeSafely(file, content) {
  const draft = file + ".tmp";
  const handle = await fs.open(draft, "w");
  try {
    await handle.writeFile(content);
    await handle.sync();
  } finally {
    await handle.close();
  }
  await fs.rename(draft, file);
}

const missing = (error) => {
  if (error.code !== "ENOENT") throw error;
  return undefined;
};

let secret;
/** 32 random bytes. The file on the disk opens only for this Windows user on
 * this computer. */
function deviceSecret() {
  secret ??= readSecret().catch((error) => {
    secret = undefined;
    throw error;
  });
  return secret;
}
async function readSecret() {
  if (!safeStorage.isEncryptionAvailable())
    throw new Error("Windows could not protect the key.");
  const file = path.join(app.getPath("userData"), "device.key");
  const saved = await fs.readFile(file).catch(missing);
  if (saved) {
    try {
      return safeStorage.decryptString(saved);
    } catch {
      // Copied from another computer, or Windows lost its own key. Keep the
      // file. The recovery code opens the records with a new secret.
      await fs.rename(file, `${file}.${Date.now()}.old`);
    }
  }
  const next = randomBytes(32).toString("base64");
  await writeSafely(file, safeStorage.encryptString(next));
  return next;
}

const backups = () =>
  path.join(app.getPath("documents"), "Bigasan POS Backups");
const daily = /^Bigasan-\d{4}-\d{2}-\d{2}\.bigasan$/;
const keepDays = 60;

async function saveBackup(day, text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || typeof text !== "string" || !text)
    throw new Error("This is not a backup.");
  const folder = backups();
  await fs.mkdir(folder, { recursive: true });
  const file = path.join(folder, `Bigasan-${day}.bigasan`);
  const before = await fs.stat(file).catch(missing);
  // Much smaller means that the records were replaced today. Keep both.
  if (before && text.length < before.size * 0.8)
    await fs.rename(
      file,
      path.join(folder, `Bigasan-${day}-earlier-${Date.now()}.bigasan`),
    );
  await writeSafely(file, text);
  const old = (await fs.readdir(folder))
    .filter((name) => daily.test(name))
    .sort()
    .slice(0, -keepDays);
  for (const name of old) await fs.unlink(path.join(folder, name));
}

function openWindow() {
  window = new BrowserWindow({
    width: 1366,
    height: 850,
    minWidth: 380,
    minHeight: 560,
    show: false,
    backgroundColor: "#f8f9f5",
    icon: path.join(pages, "icon-512.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
      spellcheck: false,
    },
  });
  window.once("ready-to-show", () => {
    window?.maximize();
    window?.show();
  });
  window.on("closed", () => {
    window = undefined;
  });
  void window.loadURL(home);
}

// The app never leaves its own page, and nothing opens a second window.
app.on("web-contents-created", (_event, contents) => {
  const stay = (event) => {
    if (event.url !== home) event.preventDefault();
  };
  contents.on("will-navigate", stay);
  contents.on("will-redirect", stay);
  contents.on("will-attach-webview", (event) => event.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
});
app.on("second-instance", () => {
  if (window?.isMinimized()) window.restore();
  window?.focus();
});
app.on("window-all-closed", () => app.quit());

/** Answers only the app's own page. */
function answer(name, work) {
  ipcMain.handle(name, (event, ...values) => {
    if (
      event.senderFrame !== window?.webContents.mainFrame ||
      event.senderFrame.url !== home
    )
      throw new Error("Not allowed.");
    return work(...values);
  });
}

void app.whenReady().then(() => {
  // Lets the tests run on a Linux computer without a key store.
  if (!app.isPackaged && process.platform === "linux")
    safeStorage.setUsePlainTextEncryption(true);
  Menu.setApplicationMenu(null);
  protocol.handle("app", serve);
  const allowed = ["clipboard-sanitized-write", "persistent-storage"];
  session.defaultSession.setPermissionRequestHandler((_page, name, reply) =>
    reply(allowed.includes(name)),
  );
  session.defaultSession.setPermissionCheckHandler((_page, name) =>
    allowed.includes(name),
  );
  answer("device-secret", deviceSecret);
  answer("save-backup", saveBackup);
  answer("show-backups", async () => {
    await fs.mkdir(backups(), { recursive: true });
    await shell.openPath(backups());
  });
  const lock = () => window?.webContents.send("lock");
  powerMonitor.on("lock-screen", lock);
  powerMonitor.on("suspend", lock);
  openWindow();
});
