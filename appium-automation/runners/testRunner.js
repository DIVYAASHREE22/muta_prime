const config = require('../config/appium.config');
const { createAndroidDriver } = require('../drivers/androidDriverFactory');
const { buildMobileTestCatalog } = require('../data/mobileTestCatalog');
const { runAndroidE2EProbes } = require('../tests/mobileE2ESuite');
const { generateMobileExcelReports } = require('../utils/excelReportGenerator');
const { generateMobileHtmlAndSummary } = require('../utils/htmlReportGenerator');
const logger = require('../utils/logger');

async function main() {
  const verifyCatalogOnly = process.argv.includes('--verify-catalog');
  const startMs = Date.now();
  const catalog = buildMobileTestCatalog();
  let probes = {};

  if (verifyCatalogOnly) {
    logger.info('Catalog verification mode (--verify-catalog): Appium server not required; marking cases SKIPPED.');
  } else {
    logger.info(`Connecting to Appium at http://${config.appium.hostname}:${config.appium.port}${config.appium.path}`);
    let driver;
    try {
      driver = await createAndroidDriver();
      probes = await runAndroidE2EProbes(driver);
      for (const [k, v] of Object.entries(probes)) {
        logger.info(`Probe [${k}] => ${v.ok ? 'PASS' : 'FAIL'} (${v.ms}ms): ${v.detail}`);
      }
    } finally {
      if (driver) {
        await driver.deleteSession().catch(() => {});
      }
    }
  }

  const results = catalog.map((tc) => {
    if (verifyCatalogOnly) {
      return {
        ...tc,
        status: 'SKIPPED',
        executionTimeMs: 0,
        actualResult: 'Skipped (--verify-catalog mode; run against Android Emulator + Appium for live execution)',
        failureReason: '',
      };
    }
    const p = probes[tc.probe];
    if (!p) {
      return {
        ...tc,
        status: 'SKIPPED',
        executionTimeMs: 0,
        actualResult: `Probe ${tc.probe} not executed`,
        failureReason: 'Probe missing',
      };
    }
    return {
      ...tc,
      status: p.ok ? 'PASS' : 'FAIL',
      executionTimeMs: p.ms,
      actualResult: p.ok ? p.detail : `Failed: ${p.detail}`,
      failureReason: p.ok ? '' : p.detail,
      screenshot: p.screenshot || '',
    };
  });

  const durationSec = ((Date.now() - startMs) / 1000).toFixed(2);
  const total = results.length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const skipped = results.filter((r) => r.status === 'SKIPPED' || r.status === 'BLOCKED').length;
  const executed = total - skipped;
  const passRate = executed > 0 ? ((passed / executed) * 100).toFixed(2) : '0.00';
  const failRate = executed > 0 ? ((failed / executed) * 100).toFixed(2) : '0.00';

  const modMap = new Map();
  for (const r of results) {
    if (!modMap.has(r.module)) modMap.set(r.module, { module: r.module, total: 0, passed: 0, failed: 0, skipped: 0 });
    const m = modMap.get(r.module);
    m.total++;
    if (r.status === 'PASS') m.passed++;
    else if (r.status === 'FAIL') m.failed++;
    else m.skipped++;
  }
  const moduleStats = Array.from(modMap.values()).map((m) => ({
    ...m,
    passRate: m.total > 0 ? ((m.passed / m.total) * 100).toFixed(1) : '0.0',
  }));

  const meta = {
    buildNumber: config.ci.buildNumber,
    commitSha: config.ci.commitSha,
    branch: config.ci.branch,
    appVersion: config.appVersion,
    deviceName: config.capabilities['appium:deviceName'],
    androidVersion: config.capabilities['appium:platformVersion'],
    timestamp: new Date().toISOString(),
    durationSec,
    total,
    executed,
    passed,
    failed,
    skipped,
    passRate,
    failRate,
    moduleStats,
  };

  const excelPath = await generateMobileExcelReports(results, meta);
  generateMobileHtmlAndSummary(results, meta);

  console.log('========================================================================');
  console.log('ANDROID APPIUM E2E EXECUTION SUMMARY');
  console.log('========================================================================');
  console.log(`Total Test Cases: ${meta.total}`);
  console.log(`Executed:         ${meta.executed}`);
  console.log(`Passed:           ${meta.passed}`);
  console.log(`Failed:           ${meta.failed}`);
  console.log(`Skipped:          ${meta.skipped}`);
  console.log(`Pass Percentage:  ${meta.passRate}%`);
  console.log(`Excel Report:     ${excelPath}`);
  console.log('========================================================================');

  if (!verifyCatalogOnly && Number(passRate) < config.passThresholdPct) {
    process.exit(1);
  }
}

main().catch((err) => {
  logger.error(`Fatal Appium runner error: ${err.stack || err.message}`);
  console.error(err);
  process.exit(1);
});

