const fs = require('fs');
const path = require('path');
const config = require('../config/env.config');

fs.mkdirSync(config.paths.screenshotsDir, { recursive: true });
fs.mkdirSync(config.paths.localScreenshotsDir, { recursive: true });

async function captureScreenshot(driver, filePrefix) {
  const safeName = filePrefix.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `${safeName}.png`;
  const targetPath = path.join(config.paths.screenshotsDir, fileName);
  const localPath = path.join(config.paths.localScreenshotsDir, fileName);
  try {
    const base64 = await driver.takeScreenshot();
    const buf = Buffer.from(base64, 'base64');
    fs.writeFileSync(targetPath, buf);
    fs.writeFileSync(localPath, buf);
    return `Screenshots/${fileName}`;
  } catch {
    return null;
  }
}

module.exports = { captureScreenshot };

