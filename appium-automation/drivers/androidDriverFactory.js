const { remote } = require('webdriverio');
const { execSync } = require('child_process');
const config = require('../config/appium.config');

async function createAndroidDriver(customCaps = {}) {
  const caps = { ...config.capabilities, ...customCaps };
  Object.keys(caps).forEach((k) => {
    if (caps[k] === undefined) delete caps[k];
  });

  const driver = await remote({
    hostname: config.appium.hostname,
    port: config.appium.port,
    path: config.appium.path,
    logLevel: 'warn',
    capabilities: caps,
  });

  return driver;
}

function captureLogcat(outPath) {
  try {
    const out = execSync('adb logcat -d -t 500', { encoding: 'utf8', timeout: 8000 });
    require('fs').writeFileSync(outPath, out, 'utf8');
    return true;
  } catch {
    return false;
  }
}

module.exports = { createAndroidDriver, captureLogcat };

