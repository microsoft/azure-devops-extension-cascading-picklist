const { defineConfig } = require('@playwright/test');

const baseURL = 'http://127.0.0.1:44301';

module.exports = defineConfig({
  testDir: './tests/browser',
  use: {
    baseURL,
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'webpack serve --config tests/browser/webpack.config.js',
    url: `${baseURL}/confighub.html`,
  },
});
