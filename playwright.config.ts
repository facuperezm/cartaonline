import { defineConfig } from '@playwright/test'

const baseURL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://127.0.0.1:3217'
if (new URL(baseURL).hostname !== '127.0.0.1')
  throw Error('Browser tests require a local server on 127.0.0.1')
export default defineConfig({
  testDir: 'tests',
  workers: 1,
  timeout: 45000,
  webServer: process.env.CI
    ? {
        command: 'pnpm start --hostname 127.0.0.1 --port 3217',
        url: 'http://127.0.0.1:3217',
        reuseExistingServer: false,
      }
    : undefined,
  outputDir: '.next-local/test-results',
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: [
        '--disable-background-networking',
        '--use-mock-keychain',
        '--password-store=basic',
      ],
    },
    // Traces of the sign-in flow would contain local test codes.
    trace: 'off',
  },
})
