const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const RESULTS_DIR = path.join(ROOT_DIR, 'Test Results');
const DEFAULT_APK = path.resolve(ROOT_DIR, '..', 'app-release.apk');

module.exports = {
  appium: {
    hostname: process.env.APPIUM_HOST || '127.0.0.1',
    port: Number(process.env.APPIUM_PORT || 4723),
    path: process.env.APPIUM_BASE_PATH || '/',
  },
  capabilities: {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
    'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION || '14',
    'appium:udid': process.env.ANDROID_UDID || undefined,
    'appium:app': process.env.APK_PATH || DEFAULT_APK,
    'appium:appPackage': process.env.APP_PACKAGE || 'com.example.muta_prime',
    'appium:appActivity': process.env.APP_ACTIVITY || '.MainActivity',
    'appium:autoGrantPermissions': true,
    'appium:enableMultiWindows': true,
    'appium:newCommandTimeout': 120,
    'appium:noReset': false,
  },
  appVersion: process.env.APP_VERSION || '1.0.0',
  explicitWaitMs: Number(process.env.EXPLICIT_WAIT_MS || 15000),
  maxRetries: Number(process.env.MAX_RETRIES || 2),
  parallelWorkers: Number(process.env.PARALLEL_WORKERS || 1),
  passThresholdPct: Number(process.env.PASS_THRESHOLD_PCT || 95),
  paths: {
    root: ROOT_DIR,
    results: RESULTS_DIR,
    excelDir: path.join(RESULTS_DIR, 'Excel'),
    htmlDir: path.join(RESULTS_DIR, 'HTML'),
    jsonDir: path.join(RESULTS_DIR, 'JSON'),
    screenshotsDir: path.join(RESULTS_DIR, 'Screenshots'),
    logsDir: path.join(RESULTS_DIR, 'Logs'),
    summaryDir: path.join(RESULTS_DIR, 'Summary'),
    localReportsDir: path.join(ROOT_DIR, 'reports'),
    localScreenshotsDir: path.join(ROOT_DIR, 'screenshots'),
    localLogsDir: path.join(ROOT_DIR, 'logs'),
    resourcesDir: path.join(ROOT_DIR, 'resources'),
  },
  ci: {
    buildNumber: process.env.GITHUB_RUN_NUMBER || 'local-1',
    commitSha: process.env.GITHUB_SHA || 'workspace-head',
    branch: process.env.GITHUB_REF_NAME || 'main',
    repository: process.env.GITHUB_REPOSITORY || 'DIVYAASHREE22/muta_prime',
  },
};

