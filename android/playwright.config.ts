import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "app.spec.ts",
  timeout: 240_000,
  expect: { timeout: 30_000 },
  use: { actionTimeout: 30_000 },
});
