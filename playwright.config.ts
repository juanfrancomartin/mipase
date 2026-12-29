import { defineConfig, devices } from "@playwright/test";

/** Necesita `npm run build` antes. Usa la base de DATABASE_URL: nunca lo corras contra producción. */
const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/mipase";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error("Los tests E2E solo corren contra una base local");
export default defineConfig({
  testDir: "e2e", timeout: 40_000, fullyParallel: true, workers: 2,
  use: { actionTimeout: 8_000, baseURL: "http://localhost:3100", ...devices["Pixel 7"], locale: "es-AR", permissions: ["clipboard-read", "clipboard-write"] },
  webServer: {
    command: "npx next start -p 3100 > .next/e2e.log 2>&1", url: "http://localhost:3100/ingresar", reuseExistingServer: false,
    env: { DATABASE_URL: url, APP_SECRET: "solo-para-tests-".repeat(3), CRON_SECRET: "cron-e2e", APP_URL: "http://localhost:3100", EMAIL_EN_CONSOLA: "1", RESEND_API_KEY: "" },
  },
});
