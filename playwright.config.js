// Playwright runs the page in headless Chromium. It starts a static server for the tests and stops it afterwards.
import {defineConfig} from '@playwright/test';

const PORT = 8123;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: {width: 1300, height: 900},
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: true,
    stderr: 'ignore',   // python's http.server logs every request on stderr
  },
  projects: [{name: 'chromium', use: {browserName: 'chromium'}}],
});
