import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/consumer',
  testMatch: '**/*.spec.ts',
  use: { baseURL: process.env.FEEDBACK_DEMO_URL, browserName: 'chromium', trace: 'retain-on-failure' },
  reporter: 'list',
})
