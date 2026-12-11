const fs = require('fs');
const path = require('path');
const config = require('../config/appium.config');

fs.mkdirSync(config.paths.screenshotsDir, { recursive: true });
fs.mkdirSync(config.paths.localScreenshotsDir, { recursive: true });

async function captureMobileScreenshot(driver, label) {
  if (!driver) return null;
  const safe = label.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `${safe}.png`;
  try {
    const b64 = await driver.takeScreenshot();
    const buf = Buffer.from(b64, 'base64');
    fs.writeFileSync(path.join(config.paths.screenshotsDir, fileName), buf);
    fs.writeFileSync(path.join(config.paths.localScreenshotsDir, fileName), buf);
    return `Screenshots/${fileName}`;
  } catch {
    return null;
  }
}

module.exports = { captureMobileScreenshot };

