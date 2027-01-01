import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import afterBuild from "./src/build/after-build.mjs";

// The address the site is served at, for links, the sitemap and share cards. Set SITE_URL on another domain.
const site = process.env.SITE_URL || "https://myghstats.vercel.app";

export default defineConfig({
  site,
  integrations: [react(), afterBuild()],
  server: { port: Number(process.env.PORT) || 4321 },
  devToolbar: { enabled: false },
  // `npm run dev` starts the functions in api/ on API_PORT, and the site hands /api to them.
  vite: { server: { proxy: { "/api": `http://localhost:${process.env.API_PORT || 3001}` } } },
});
