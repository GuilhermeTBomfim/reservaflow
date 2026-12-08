import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const backend = process.env.RESERVAFLOW_API_PROXY ?? "http://127.0.0.1:8000";
const proxy = {
  "/api": { target: backend, xfwd: true },
  "/health": backend,
  "/docs": backend,
  "/openapi.json": backend,
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: { proxy },
  preview: { proxy },
  test: { environment: "jsdom", include: ["src/**/*.test.tsx"] },
});
