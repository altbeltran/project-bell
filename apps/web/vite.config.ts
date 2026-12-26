import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

export default defineConfig({
  plugins: [react()],
  server: {
    strictPort: true,
    // The browser's address is passed through, so the server's same-site check works in development too
    proxy: { "/api": { target: env["API_URL"] ?? "http://127.0.0.1:8787", changeOrigin: false } },
  },
  build: { target: "es2023" },
});
