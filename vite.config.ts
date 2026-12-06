import { defineConfig } from "vite";
import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";

const rawBasePath =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.BASE_PATH ?? "";
const basePath: "" | `/${string}` = rawBasePath.startsWith("/")
  ? (rawBasePath as `/${string}`)
  : "";

export default defineConfig({
  plugins: [
    sveltekit({
      preprocess: vitePreprocess(),
      adapter: adapter({
        fallback: "200.html"
      }),
      paths: {
        base: basePath
      }
    }),
    tailwindcss()
  ],
  clearScreen: false,
  server: {
    host: "0.0.0.0",
    port: 1420,
    strictPort: true,
    allowedHosts: true
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    allowedHosts: true
  },
  envPrefix: ["VITE_", "TAURI_ENV_"]
});
