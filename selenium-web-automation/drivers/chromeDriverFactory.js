const { Builder, logging } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const config = require('../config/env.config');

/**
 * Creates a configured Headless Chrome WebDriver instance with browser console logging.
 */
async function createChromeDriver(viewport = { width: 1440, height: 900 }) {
  const options = new chrome.Options();

  if (config.headless) {
    options.addArguments('--headless=new');
  }
  options.addArguments(
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--disable-extensions',
    `--window-size=${viewport.width},${viewport.height}`,
    '--ignore-certificate-errors'
  );

  const prefs = new logging.Preferences();
  prefs.setLevel(logging.Type.BROWSER, logging.Level.ALL);
  options.setLoggingPrefs(prefs);

  const driver = await new Builder()
    .forBrowser('chrome')
    .setChromeOptions(options)
    .build();

  await driver.manage().setTimeouts({
    implicit: 2000,
    pageLoad: config.pageLoadTimeoutMs,
    script: 15000,
  });

  return driver;
}

async function getBrowserLogs(driver) {
  try {
    const entries = await driver.manage().logs().get(logging.Type.BROWSER);
    return entries.map((e) => `[${e.level.name}] ${e.message}`);
  } catch {
    return [];
  }
}

module.exports = { createChromeDriver, getBrowserLogs };

