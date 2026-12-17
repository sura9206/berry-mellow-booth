import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173/berry-mellow-booth/",
    viewport: { width: 390, height: 844 },
    serviceWorkers: "allow",
    browserName: "chromium",
    launchOptions: {
      executablePath: "/usr/local/bin/google-chrome",
    },
  },
  webServer: {
    command: "npm run build && npx vite preview --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173/berry-mellow-booth/",
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
