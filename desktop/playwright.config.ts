import { defineConfig } from "@playwright/test";

const cloudURL = "http://localhost:4199";
// Runs the real desktop app. The online side is the same stand-in as in e2e.
export default defineConfig({
  testDir: ".",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: { actionTimeout: 10_000 },
  workers: 3,
  fullyParallel: true,
  webServer: {
    command: "node --experimental-strip-types e2e/cloud.ts",
    cwd: "..",
    url: cloudURL,
    env: { CLOUD_PORT: "4199" },
    reuseExistingServer: false,
  },
});
