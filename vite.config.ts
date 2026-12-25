// SPDX-FileCopyrightText: 2026 Marko Ivankovic
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  // Relative, so one build works at a domain root, under a path, or unzipped into a folder.
  base: "./",
  // Reachable from a tablet on the same network, by address or by its .local name.
  server: { host: true, allowedHosts: [".local"] },
  build: { target: "es2022" },
  plugins: [
    // Same worker as v1, on purpose: it is what moves a device that installed
    // v1 over to v2. Without one, those keep serving v1 from their cache.
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Mathemagicum",
        short_name: "Mathemagicum",
        description: "A free-to-play, source-available, on-device educational RPG.",
        start_url: ".",
        scope: ".",
        display: "standalone",
        background_color: "#4aa3c8",
        theme_color: "#4aa3c8",
        icons: [192, 512].map((size) => ({
          src: `./icon-${size}.png`,
          sizes: `${size}x${size}`,
          type: "image/png",
        })),
      },
      // Fetched at run time, so the build cannot see that the game needs them offline.
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,json}"],
        // A sheet of art may be bigger than it would otherwise keep, and there is no game without it.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
});
