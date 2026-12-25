import fs from 'node:fs'
import { defineConfig } from '@playwright/test'

const chromePath = '/usr/bin/google-chrome'
const hasSystemChrome = fs.existsSync(chromePath)

export default defineConfig({
  testDir: './tests',
  testMatch: 'first-light.spec.ts',
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    ...(hasSystemChrome ? { channel: 'chrome' } : {}),
    headless: true,
    acceptDownloads: true,
  },
  webServer: {
    command: 'npm run serve',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
})
