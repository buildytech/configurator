import { defineConfig } from "vite";

// GitHub Pages serves the site under /configurator/; VITE_BASE overrides it (for example "/" on Vercel).
export default defineConfig({
	base: process.env.VITE_BASE ?? "/configurator/",
	build: { outDir: "dist", sourcemap: false }
});
