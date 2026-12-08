import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.RESERVAFLOW_E2E_URL;
if (!baseURL)
  throw new Error("Use make test-e2e para iniciar o ambiente isolado.");

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL, ...devices["Desktop Chrome"] },
});
