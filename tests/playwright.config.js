// Browser tests for the Rob Morley site. Run them with ./run.sh (it sets SITE_URL).
const { defineConfig } = require("playwright/test");

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: "*.spec.js",
  timeout: 15000,
  expect: { timeout: 4000 },
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.SITE_URL,
    headless: true,
    locale: "en-IE",
    timezoneId: "Europe/Dublin",
  },
});
