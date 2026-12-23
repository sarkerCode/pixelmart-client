import { defineConfig, devices } from "@playwright/test";

/**
 * B5 smoke tests: production build served locally, guest-only scope
 * (public routes load + dashboard/checkout guard redirects). No
 * mutating calls and no signed-in flows — those need seeded test
 * accounts and stay manual until a test-data strategy exists.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm run start -- -p 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 600_000,
  },
});
