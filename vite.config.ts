import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// Everyone with the app can read the key in it. A secret key opens the whole
// database, so a build must never contain one.
function refuseSecretKey(key = ""): Plugin {
  const payload = key.trim().split(".")[1] ?? "";
  if (
    key.trim().startsWith("sb_secret_") ||
    Buffer.from(payload, "base64url").toString().includes("service_role")
  )
    throw new Error("This is a secret key. Use the publishable key instead.");
  return { name: "refuse-secret-key" };
}

// The installed app starts at its lock screen, and may only load its own files
// and talk to its own online copy.
const installedApp = (cloud?: string): Plugin => ({
  name: "installed-app",
  transformIndexHtml: {
    order: "pre",
    handler: (html) =>
      html.replace("/src/main.tsx", "/src/gate.tsx").replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${[
      "default-src 'none'",
      "script-src 'self'",
      "style-src 'self'",
      "img-src 'self' data:",
      "font-src 'self'",
      `connect-src 'self'${cloud ? " " + new URL(cloud).origin : ""}`,
      "base-uri 'none'",
      "form-action 'none'",
      "object-src 'none'",
    ].join("; ")}" />`,
      ),
  },
});

export default defineConfig(({ mode }) => ({
  // Keep ordinary browser tests isolated from the shop's Supabase project.
  envPrefix: mode === "test-local" ? "LOCAL_TEST_" : "VITE_",
  build: mode === "native" ? { outDir: "dist-app" } : {},
  plugins: [
    refuseSecretKey(loadEnv(mode, ".", "VITE_").VITE_SUPABASE_PUBLISHABLE_KEY),
    ...(mode === "native"
      ? [installedApp(loadEnv(mode, ".", "VITE_").VITE_SUPABASE_URL?.trim())]
      : []),
    react(),
    tailwind(),
    VitePWA({
      // The installed app already has its files on the device.
      disable: mode === "native",
      // A new version replaces the old one at the next refresh. With "prompt"
      // the old version stays until every tab of the app is closed.
      registerType: "autoUpdate",
      manifest: {
        name: "Bigasan POS",
        short_name: "Bigasan",
        theme_color: "#145c43",
        background_color: "#f8f9f5",
        display: "standalone",
        icons: [192, 512].map((size) => ({
          src: "/icon-" + size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,woff2,svg,png}"],
        navigateFallback: "/index.html",
      },
    }),
  ],
}));
