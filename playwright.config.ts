import { defineConfig } from "@playwright/test";

const live = process.env.LIVE_SYNC === "1";
const localURL = "http://localhost:4196";
const liveURL = "http://localhost:4173";
// A shared shop needs an online side. A local stand-in runs the real SQL files.
const sharedURL = "http://localhost:4197";
const cloudURL = "http://localhost:4198";

export default defineConfig({
  testDir: "e2e",
  timeout: 120000,
  expect: { timeout: 15000 },
  use: { actionTimeout: 8000 },
  projects: [
    {
      name: "local",
      use: { baseURL: localURL },
      grepInvert: live ? /@cloud/ : undefined,
      testIgnore: /shared\.spec/,
    },
    {
      name: "shared",
      use: { baseURL: sharedURL },
      testMatch: /shared\.spec/,
    },
    ...(live
      ? [{ name: "hosted", use: { baseURL: liveURL }, grep: /@cloud/ }]
      : []),
  ],
  webServer: [
    {
      command: "npm run preview:test",
      url: localURL,
      reuseExistingServer: false,
    },
    {
      command: "node --experimental-strip-types e2e/cloud.ts",
      url: cloudURL,
      reuseExistingServer: false,
    },
    {
      command:
        "npx vite build --outDir .tmp/test-shared && npx vite preview --outDir .tmp/test-shared --port 4197 --strictPort",
      url: sharedURL,
      reuseExistingServer: false,
      // These win over .env.local, so tests never reach the real project.
      env: {
        VITE_SUPABASE_URL: cloudURL,
        VITE_SUPABASE_PUBLISHABLE_KEY: "test-key",
      },
    },
    ...(live
      ? [
          {
            command: "npm run preview -- --port 4173 --strictPort",
            url: liveURL,
            reuseExistingServer: true,
          },
        ]
      : []),
  ],
});
