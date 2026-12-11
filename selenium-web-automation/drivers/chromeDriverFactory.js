const fs = require('fs');
const { Builder, logging } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const config = require('../config/env.config');
const logger = require('../utils/logger');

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
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--disable-extensions',
    '--disable-features=VizDisplayCompositor',
    `--window-size=${viewport.width},${viewport.height}`,
    '--ignore-certificate-errors'
  );

  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    logger.info(`Using CHROME_PATH=${process.env.CHROME_PATH}`);
    options.setChromeBinaryPath(process.env.CHROME_PATH);
  }

  const prefs = new logging.Preferences();
  prefs.setLevel(logging.Type.BROWSER, logging.Level.ALL);
  options.setLoggingPrefs(prefs);

  const builder = new Builder()
    .forBrowser('chrome')
    .setChromeOptions(options);

  if (process.env.CHROMEDRIVER_PATH && fs.existsSync(process.env.CHROMEDRIVER_PATH)) {
    logger.info(`Using CHROMEDRIVER_PATH=${process.env.CHROMEDRIVER_PATH}`);
    builder.setChromeService(new chrome.ServiceBuilder(process.env.CHROMEDRIVER_PATH));
  }

  const driver = await builder.build();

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

