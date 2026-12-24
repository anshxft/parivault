import { defineConfig, devices } from '@playwright/test'

const PORT = 5193
/** Everything runs against the finished build. Outside servers are cut off unless a test asks for them: see e2e/setup.ts. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3,
  retries: 0,
  timeout: 45_000,
  reporter: [['line'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: { command: `npx vite preview --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false },
  projects: [
    { name: 'Chromium', use: devices['Desktop Chrome'] },
    { name: 'Firefox', use: devices['Desktop Firefox'] },
    { name: 'WebKit', use: devices['Desktop Safari'] },
    { name: 'Android phone', use: devices['Pixel 7'] },
    { name: 'iPhone', use: devices['iPhone 14'] },
  ],
})
