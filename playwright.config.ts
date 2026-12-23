import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 3103)
const mockPort = Number(process.env.E2E_MOCK_PORT ?? 4010)
const baseURL = `http://127.0.0.1:${port}`
const mockURL = `http://127.0.0.1:${mockPort}`

// E2E runs against the bundled local mock by default. Set E2E_API_URL to point
// the same suite at the real JSONPlaceholder (or another compatible mirror).
const externalApiURL = process.env.E2E_API_URL?.trim()
const apiURL = externalApiURL || mockURL

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [/no-js\.spec\.ts$/, /a11y\.spec\.ts$/],
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
      testIgnore: [/no-js\.spec\.ts$/, /a11y\.spec\.ts$/],
    },
    {
      name: 'no-js',
      use: { ...devices['Desktop Chrome'], javaScriptEnabled: false },
      testMatch: /no-js\.spec\.ts$/,
    },
    {
      name: 'a11y',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /a11y\.spec\.ts$/,
    },
  ],
  webServer: [
    ...(externalApiURL
      ? []
      : [
          {
            // Deterministic local JSONPlaceholder stand-in (with [slow]/[fail] hooks).
            command: 'node e2e/mock-api/server.mjs',
            url: `${mockURL}/__health`,
            reuseExistingServer: !process.env.CI,
            timeout: 30_000,
            env: {
              ...process.env,
              MOCK_API_HOST: '127.0.0.1',
              MOCK_API_PORT: String(mockPort),
            },
          },
        ]),
    {
      // Wait for the API, build (prerendering all static pages), then run standalone.
      command: 'node scripts/wait-for-api.mjs && npm run build && node scripts/start-standalone.mjs',
      url: `${baseURL}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        ...process.env,
        PORT: String(port),
        HOSTNAME: '127.0.0.1',
        JSONPLACEHOLDER_API_URL: apiURL,
        SITE_URL: baseURL,
      },
    },
  ],
})
