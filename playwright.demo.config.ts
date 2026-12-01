import { defineConfig } from '@playwright/test'

const origin = 'http://127.0.0.1:4175'
const baseURL = `${origin}/Feedbacks-React-Tool/`

export default defineConfig({
  testDir: './demo',
  testMatch: '**/*.spec.ts',
  use: { baseURL, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run demo:preview -- --host 127.0.0.1 --port 4175 --strictPort --bypass-lock',
    url: baseURL,
  },
})
