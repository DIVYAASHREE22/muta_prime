const logger = require('../utils/logger');
const { captureMobileScreenshot } = require('../utils/screenshotUtil');
const { captureLogcat } = require('../drivers/androidDriverFactory');
const path = require('path');
const config = require('../config/appium.config');

async function executeWithRetry(driver, key, maxRetries, fn) {
  let lastErr = null;
  const t0 = Date.now();
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const detail = await fn();
      return {
        ok: true,
        ms: Math.max(1, Date.now() - t0),
        detail,
      };
    } catch (err) {
      lastErr = err;
      logger.warn(`[RetryListener] ${key} attempt ${attempt}/${maxRetries} failed: ${err.message}`);
    }
  }

  const shot = await captureMobileScreenshot(driver, `FAIL_${key}`);
  captureLogcat(path.join(config.paths.logsDir, `logcat_${key}.txt`));
  return {
    ok: false,
    ms: Math.max(1, Date.now() - t0),
    detail: lastErr ? lastErr.message : 'Unknown Appium error',
    stackTrace: lastErr ? lastErr.stack : '',
    screenshot: shot,
  };
}

module.exports = { executeWithRetry };

