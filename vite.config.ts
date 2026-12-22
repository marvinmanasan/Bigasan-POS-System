import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig(({ mode }) => ({
  // Keep ordinary browser tests isolated from the shop's Supabase project.
  envPrefix: mode === "test-local" ? "LOCAL_TEST_" : "VITE_",
  plugins: [
    react(),
    tailwind(),
    VitePWA({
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
