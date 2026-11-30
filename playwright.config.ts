import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against the static build, the same files GitHub Pages serves,
// in Local Demo Mode (no cloud keys), on a desktop and a phone-sized screen.
const PORT = 4173;
const CI = !!process.env.CI;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run build && node scripts/serve-static.mjs .next-e2e " + PORT,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !CI,
    timeout: 240_000,
    env: {
      STATIC_EXPORT: "1",
      NEXT_DIST_DIR: ".next-e2e",
      // Blank cloud keys keep the build in Local Demo Mode even when .env.local has real ones.
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      NEXT_PUBLIC_BASE_PATH: "",
    },
  },
});
