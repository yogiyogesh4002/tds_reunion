import { defineConfig, devices } from '@playwright/test'

/**
 * Tests run against the real dev server, which also serves the api/ handlers,
 * so an upload goes all the way to Google Drive exactly as it will in
 * production. Nothing is mocked.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.TEST_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      // A small phone, because that is what the guests will use and it is
      // where a below-the-fold button actually hides.
      name: 'phone',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: process.env.TEST_BASE_URL
    ? undefined
    : {
        command: 'npx vite --port 5173 --strictPort',
        url: 'http://localhost:5173',
        reuseExistingServer: true,
        timeout: 120_000,
      },
})
