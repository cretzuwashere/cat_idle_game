import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173/cat_idle_game/';

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['line'], ['github']] : 'list',
  // At home the installed Chrome is used, so nothing has to be downloaded; CI installs the matching Chromium.
  use: { baseURL: url, trace: 'retain-on-failure', channel: process.env.CI ? undefined : 'chrome' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  // Tests run against the production build: build first (npm run build).
  webServer: { command: 'npm run preview', url, reuseExistingServer: !process.env.CI },
});
