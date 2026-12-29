import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/**/*.test.ts"], globalSetup: "./tests/preparar.ts", env: { APP_SECRET: "solo-para-tests-".repeat(3) } },
});
