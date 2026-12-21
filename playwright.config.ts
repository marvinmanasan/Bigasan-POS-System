import { defineConfig } from "@playwright/test";

const live = process.env.LIVE_SYNC === "1";
const localURL = "http://localhost:4196";
const liveURL = "http://localhost:4173";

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
