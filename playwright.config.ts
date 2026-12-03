import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const port = 3198;
export default defineConfig({
  testDir: "tests/browser",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 13000 },
  use: {
    actionTimeout: 16000,
    navigationTimeout: 25000,
    baseURL: "http://127.0.0.1:" + port,
    viewport: { width: 1280, height: 800 },
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (existsSync("/usr/lib/chromium/chromium")
          ? "/usr/bin/chromium"
          : undefined),
    },
  },
  webServer: {
    command: "node scripts/browser-practice.mjs",
    url: "http://127.0.0.1:" + port,
    env: { PORT: String(port) },
    reuseExistingServer: false,
    timeout: 45000,
  },
  reporter: "list",
});
