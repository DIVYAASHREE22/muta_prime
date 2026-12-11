const path = require('path');

/**
 * Environment Configuration for Selenium Live E2E Testing.
 * BASE_URL must point to the live deployed web application (e.g. GitHub Pages or Vercel).
 * Localhost / 127.0.0.1 URLs are explicitly rejected by policy.
 */
function resolveBaseUrl() {
  const raw = (process.env.BASE_URL || 'https://muta-primer-mobile.vercel.app').trim();
  const normalized = raw.endsWith('/') ? raw : `${raw}/`;

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch (err) {
    throw new Error(`Invalid BASE_URL "${raw}": ${err.message}`);
  }

  const forbiddenHosts = ['localhost', '127.0.0.1', '0.0.0.0', '::1'];
  if (forbiddenHosts.includes(parsed.hostname.toLowerCase())) {
    throw new Error(
      `POLICY VIOLATION: Selenium tests must run ONLY against a LIVE deployed URL, never against "${parsed.hostname}". Set BASE_URL to your GitHub Pages or production URL.`
    );
  }

  return normalized;
}

const ROOT_DIR = path.resolve(__dirname, '..');
const RESULTS_DIR = path.join(ROOT_DIR, 'Test Results');

module.exports = {
  baseUrl: resolveBaseUrl(),
  headless: process.env.HEADLESS !== 'false',
  explicitWaitMs: Number(process.env.EXPLICIT_WAIT_MS || 15000),
  pageLoadTimeoutMs: Number(process.env.PAGE_LOAD_TIMEOUT_MS || 30000),
  maxRetries: Number(process.env.MAX_RETRIES || 2),
  concurrency: Number(process.env.CONCURRENCY || 3),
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
  },
  ci: {
    buildNumber: process.env.GITHUB_RUN_NUMBER || 'local-1',
    commitSha: process.env.GITHUB_SHA || 'workspace-head',
    branch: process.env.GITHUB_REF_NAME || 'main',
    repository: process.env.GITHUB_REPOSITORY || 'DIVYAASHREE22/muta_prime',
  },
};

