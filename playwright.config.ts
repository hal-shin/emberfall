import { defineConfig } from '@playwright/test'

const target = process.env.EMBERFALL_URL
const url = target || 'http://127.0.0.1:4193'

export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  timeout: 60000,
  expect: { timeout: 9000 },
  outputDir: '.work/results',
  retries: 0,
  workers: 1,
  use: {
    actionTimeout: 10000,
    viewport: { width: 1000, height: 640 },
    baseURL: url,
    screenshot: 'only-on-failure',
  },
  webServer: target
    ? undefined
    : {
        command: 'pnpm exec vite preview --port 4193 --host 127.0.0.1 --strictPort',
        url,
        reuseExistingServer: false,
      },
  projects: [
    {
      name: 'chrome',
      use: {
        browserName: 'chromium',
        channel: process.env.EMBERFALL_CHROMIUM ? 'chromium' : 'chrome',
        launchOptions: { args: ['--enable-unsafe-swiftshader'] },
      },
    },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
})
