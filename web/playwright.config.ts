import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.PARIVAULT_TEST_PORT ?? 5193)
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error('Invalid frontend test port')
const outputDir = process.env.PARIVAULT_TEST_PORT ? `qa-local/run-${PORT}` : 'test-results'
/** Everything runs against the finished build. Outside servers are cut off unless a test asks for them: see e2e/setup.ts. */
export default defineConfig({
  testDir: 'e2e',
  outputDir,
  fullyParallel: true,
  workers: 3,
  retries: 0,
  timeout: 45_000,
  reporter: [['line'], ['json', { outputFile: `${outputDir}/results.json` }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: { command: `npx vite preview --port ${PORT} --strictPort --bypass-lock`, port: PORT, reuseExistingServer: false },
  projects: [
    { name: 'Chromium', use: devices['Desktop Chrome'] },
    { name: 'Firefox', use: devices['Desktop Firefox'] },
    { name: 'WebKit', use: devices['Desktop Safari'] },
    { name: 'Android phone', use: devices['Pixel 7'] },
    { name: 'iPhone', use: devices['iPhone 14'] },
  ],
})
