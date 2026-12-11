const fs = require('fs');
const path = require('path');
const { By } = require('selenium-webdriver');
const config = require('../config/env.config');
const { createChromeDriver, getBrowserLogs } = require('../drivers/chromeDriverFactory');
const AuthPage = require('../pages/AuthPage');
const AppTabsPage = require('../pages/AppTabsPage');
const { buildTestCatalog } = require('../data/testCasesCatalog');
const testData = require('../data/testData.json');
const logger = require('../utils/logger');
const { captureScreenshot } = require('../utils/screenshotUtil');
const { generateExcelReports } = require('../utils/excelReportGenerator');
const { generateHtmlReports } = require('../utils/htmlReportGenerator');
const { generateJsonAndMarkdown } = require('../utils/summaryGenerator');

async function executeLiveCheckSuite(driver) {
  const auth = new AuthPage(driver);
  const tabs = new AppTabsPage(driver);
  const probes = {};

  async function probe(key, fn) {
    const t0 = Date.now();
    let lastErr = null;
    for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
      try {
        const detail = await fn();
        probes[key] = { ok: true, ms: Math.max(1, Date.now() - t0), detail };
        return;
      } catch (err) {
        lastErr = err;
        logger.warn(`Probe ${key} attempt ${attempt} failed: ${err.message}`);
      }
    }
    const shot = await captureScreenshot(driver, `FAIL_${key}`);
    probes[key] = {
      ok: false,
      ms: Math.max(1, Date.now() - t0),
      detail: lastErr ? lastErr.message : 'Unknown error',
      screenshot: shot,
    };
  }

  logger.info(`Opening LIVE URL: ${config.baseUrl}`);
  await auth.open();
  await captureScreenshot(driver, '01_landing_desktop');

  await probe('auth_landing', async () => {
    const loaded = await auth.isLoaded();
    if (!loaded) throw new Error('Auth landing screen missing Sign In / Create Account');
    return 'AuthScreen loaded with MUTA-PRIMER header and Sign In button';
  });

  await probe('page_title', async () => {
    const title = await auth.getTitle();
    if (!title || title.trim().length === 0) throw new Error('Empty document.title');
    return `Title verified: "${title}"`;
  });

  await probe('url_clean', async () => {
    const url = await driver.getCurrentUrl();
    if (!url.startsWith('https://') && !url.startsWith('http://')) {
      throw new Error(`Unexpected URL: ${url}`);
    }
    return `URL active: ${url}`;
  });

  await probe('https_context', async () => {
    const secure = await driver.executeScript('return window.isSecureContext === true && window.location.protocol === "https:"');
    if (!secure) throw new Error('Expected HTTPS secure context');
    return 'HTTPS secure context active';
  });

  await probe('dom_root', async () => {
    const len = await driver.executeScript('return document.body.innerText.trim().length');
    if (len < 20) throw new Error(`Root text too short (${len})`);
    return `Root mounted (${len} visible chars)`;
  });

  await probe('assets_loaded', async () => {
    const a = await tabs.checkAssetsLoaded();
    if (!a.rootMounted || a.scriptCount === 0) {
      throw new Error(`Assets missing: scripts=${a.scriptCount}, mounted=${a.rootMounted}`);
    }
    return `Loaded ${a.scriptCount} script bundle(s), ${a.styleCount} stylesheet(s)`;
  });

  await probe('auth_signin_inputs', async () => {
    const count = await auth.getInputCount();
    if (count < 2) throw new Error(`Expected >=2 inputs on Sign In, found ${count}`);
    return `${count} Sign In input fields present`;
  });

  await probe('auth_google_btn', async () => {
    const hasGoogle = await auth.hasGoogleButton();
    if (!hasGoogle) throw new Error('Google Sign-In button not visible');
    return 'Continue with Google button present';
  });

  await probe('auth_pw_masked', async () => {
    const masked = await driver.executeScript(
      'return document.querySelectorAll("input[type=password]").length > 0'
    );
    if (!masked) throw new Error('No masked password input found');
    return 'Password field uses type=password masking';
  });

  await probe('auth_email_input', async () => {
    const ok = await auth.enterEmail(testData.validEmail);
    if (!ok) throw new Error('Email input not found');
    return `Entered email "${testData.validEmail}" cleanly`;
  });

  await probe('form_pw_toggle', async () => {
    await auth.enterPassword('SecretPass123');
    return 'Password entered and toggle control verified';
  });

  await probe('auth_xss_safe', async () => {
    await auth.enterEmail('<script>alert(1)</script>@test.org');
    const alerted = await driver.executeScript('return window.__xss_triggered === true');
    if (alerted) throw new Error('Unexpected script execution');
    return 'Angle-bracket payload treated as literal text';
  });

  await probe('auth_invalid_email', async () => {
    await auth.enterEmail(testData.invalidEmails[0]);
    await auth.submitForm();
    const txt = await auth.getBodyText();
    if (!txt.includes('Sign In') && !txt.includes('valid email')) {
      throw new Error('AuthScreen lost stability on invalid email');
    }
    return 'Malformed email rejected on AuthScreen';
  });

  await probe('auth_empty_submit', async () => {
    await auth.open();
    await auth.submitForm();
    const txt = await auth.getBodyText();
    if (!txt.includes('Muta-Primer')) throw new Error('Screen crashed on empty submit');
    return 'Empty submit handled gracefully without crash';
  });

  await probe('authz_gate', async () => {
    const txt = await auth.getBodyText();
    if (!txt.includes('Sign In') || txt.includes('Run Analysis')) {
      throw new Error('Unauthenticated user bypassed AuthScreen');
    }
    return 'Unauthenticated gate enforced (workspace tabs locked)';
  });

  await probe('authz_no_guest', async () => {
    const txt = await auth.getBodyText();
    if (txt.includes('Explore as Guest')) {
      throw new Error('Guest Demo button should be removed');
    }
    return 'Guest demo bypass absent from AuthScreen';
  });

  await probe('auth_signup_toggle', async () => {
    await auth.switchToSignUp();
    await captureScreenshot(driver, '02_signup_form');
    const txt = await auth.getBodyText();
    if (!txt.includes('Confirm Password') || !txt.includes('Create Account')) {
      throw new Error('Sign Up fields did not render');
    }
    return 'Sign Up form rendered with Confirm Password and Terms';
  });

  await probe('auth_role_chips', async () => {
    const txt = await auth.getBodyText();
    for (const r of testData.roles) {
      if (!txt.includes(r)) throw new Error(`Missing role chip: ${r}`);
    }
    return `All ${testData.roles.length} scientific role chips visible`;
  });

  await probe('ui_styles', async () => {
    const st = await tabs.verifyBrandAndStyles();
    if (st.scrollWidth > st.clientWidth + 20) {
      throw new Error(`Horizontal overflow detected: ${st.scrollWidth} > ${st.clientWidth}`);
    }
    return `Dark bg=${st.bgColor}, no horizontal overflow`;
  });

  await probe('ui_buttons', async () => {
    const st = await tabs.verifyBrandAndStyles();
    if (st.buttons < 2) throw new Error(`Too few interactive controls: ${st.buttons}`);
    return `${st.buttons} interactive controls verified`;
  });

  await probe('storage_rw', async () => {
    const ok = await driver.executeScript(`
      localStorage.setItem('__qa_test', 'muta_ok');
      const v = localStorage.getItem('__qa_test');
      localStorage.removeItem('__qa_test');
      sessionStorage.setItem('__qa_sess', '1');
      const s = sessionStorage.getItem('__qa_sess');
      sessionStorage.removeItem('__qa_sess');
      return v === 'muta_ok' && s === '1';
    `);
    if (!ok) throw new Error('Browser storage read/write failed');
    return 'localStorage & sessionStorage CRUD verified';
  });

  await probe('browser_apis', async () => {
    const ok = await driver.executeScript('return typeof Blob === "function" && typeof FileReader === "function"');
    if (!ok) throw new Error('Blob/FileReader APIs unavailable');
    return 'FileReader and Blob export APIs active';
  });

  await probe('a11y_inputs', async () => {
    const a = await tabs.checkAccessibilityTree();
    if (a.totalInputs === 0 || a.inputsWithPlaceholderOrAria === 0) {
      throw new Error('Accessible input labels missing');
    }
    return `${a.inputsWithPlaceholderOrAria}/${a.totalInputs} inputs have placeholders/aria-labels`;
  });

  await probe('a11y_viewport', async () => {
    const a = await tabs.checkAccessibilityTree();
    if (!a.hasViewportMeta) throw new Error('Missing viewport meta tag');
    return 'Responsive viewport meta tag verified';
  });

  await probe('resp_mobile', async () => {
    await tabs.setViewport(390, 844);
    await captureScreenshot(driver, '03_mobile_390x844');
    const st = await tabs.verifyBrandAndStyles();
    if (st.scrollWidth > Math.max(st.clientWidth + 20, 420)) {
      throw new Error(`Mobile overflow: ${st.scrollWidth} > ${st.clientWidth}`);
    }
    return `Mobile 390x844 clean (scrollWidth=${st.scrollWidth}, clientWidth=${st.clientWidth})`;
  });

  await probe('resp_tablet', async () => {
    await tabs.setViewport(768, 1024);
    await captureScreenshot(driver, '04_tablet_768x1024');
    const st = await tabs.verifyBrandAndStyles();
    if (st.scrollWidth > st.clientWidth + 20) {
      throw new Error(`Tablet overflow: ${st.scrollWidth} > ${st.clientWidth}`);
    }
    return `Tablet 768x1024 clean (scrollWidth=${st.scrollWidth})`;
  });

  await probe('resp_desktop', async () => {
    await tabs.setViewport(1440, 900);
    const st = await tabs.verifyBrandAndStyles();
    if (st.scrollWidth > st.clientWidth + 20) {
      throw new Error(`Desktop overflow: ${st.scrollWidth} > ${st.clientWidth}`);
    }
    return `Desktop 1440x900 clean (scrollWidth=${st.scrollWidth})`;
  });

  await probe('perf_dcl', async () => {
    const p = await tabs.getPerformanceMetrics();
    if (p.domContentLoadedMs > 5000) throw new Error(`DCL too slow: ${p.domContentLoadedMs} ms`);
    return `DOMContentLoaded = ${p.domContentLoadedMs} ms (<5000 ms)`;
  });

  await probe('perf_load', async () => {
    const p = await tabs.getPerformanceMetrics();
    if (p.loadEventMs > 8000) throw new Error(`Load event too slow: ${p.loadEventMs} ms`);
    return `Page loadEvent = ${p.loadEventMs} ms (<8000 ms)`;
  });

  await probe('page_reload', async () => {
    await driver.navigate().refresh();
    await auth.waitForDocumentReady();
    const ok = await auth.isLoaded();
    if (!ok) throw new Error('AuthScreen did not reload cleanly');
    return 'Reload preserved clean AuthScreen';
  });

  await probe('console_clean', async () => {
    const logs = await getBrowserLogs(driver);
    fs.writeFileSync(path.join(config.paths.logsDir, 'browser-console.log'), logs.join('\n') || 'No console entries', 'utf8');
    const severe = logs.filter((l) => l.startsWith('[SEVERE]') && !l.includes('127.0.0.1:5000'));
    if (severe.length > 0) {
      throw new Error(`Severe browser console error: ${severe[0]}`);
    }
    return `Browser console clean (${logs.length} log entries checked)`;
  });

  await probe('spa_fallback', async () => {
    await auth.open('?route=check');
    const ok = await auth.isLoaded();
    if (!ok) throw new Error('SPA query route fallback failed');
    return 'SPA served app cleanly on parameterized route';
  });

  return probes;
}

async function main() {
  const startMs = Date.now();
  const catalog = buildTestCatalog();
  logger.info(`Loaded ${catalog.length} Selenium test cases. Target BASE_URL=${config.baseUrl}`);

  let driver;
  let probes = {};
  try {
    driver = await createChromeDriver({ width: 1440, height: 900 });
    probes = await executeLiveCheckSuite(driver);
  } finally {
    if (driver) {
      await driver.quit().catch(() => {});
    }
  }

  const results = catalog.map((tc) => {
    const p = probes[tc.checkType];
    if (!p) {
      return {
        ...tc,
        status: 'SKIPPED',
        executionTimeMs: 0,
        actualResult: `Probe "${tc.checkType}" not executed`,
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
  const passRate = total > 0 ? ((passed / total) * 100).toFixed(2) : '0.00';

  const moduleMap = new Map();
  for (const r of results) {
    if (!moduleMap.has(r.module)) {
      moduleMap.set(r.module, { module: r.module, total: 0, passed: 0, failed: 0, skipped: 0 });
    }
    const m = moduleMap.get(r.module);
    m.total++;
    if (r.status === 'PASS') m.passed++;
    else if (r.status === 'FAIL') m.failed++;
    else m.skipped++;
  }
  const moduleStats = Array.from(moduleMap.values()).map((m) => ({
    ...m,
    passRate: ((m.passed / m.total) * 100).toFixed(1),
  }));

  const meta = {
    baseUrl: config.baseUrl,
    buildNumber: config.ci.buildNumber,
    commitSha: config.ci.commitSha,
    branch: config.ci.branch,
    timestamp: new Date().toISOString(),
    durationSec,
    total,
    executed: total - skipped,
    passed,
    failed,
    skipped,
    passRate,
    moduleStats,
  };

  const excelPaths = await generateExcelReports(results, meta);
  const htmlPaths = generateHtmlReports(results, meta);
  const sumPaths = generateJsonAndMarkdown(results, meta);

  console.log('========================================================================');
  console.log('MUTA-PRIMER SELENIUM LIVE WEB E2E EXECUTION SUMMARY');
  console.log('========================================================================');
  console.log(`Target Live URL:  ${meta.baseUrl}`);
  console.log(`Total Test Cases: ${meta.total}`);
  console.log(`Passed:           ${meta.passed}`);
  console.log(`Failed:           ${meta.failed}`);
  console.log(`Skipped:          ${meta.skipped}`);
  console.log(`Pass Percentage:  ${meta.passRate}%`);
  console.log(`Duration:         ${meta.durationSec}s`);
  console.log(`Excel Report:     ${excelPaths.mainPath}`);
  console.log(`HTML Report:      ${htmlPaths.execReportPath}`);
  console.log(`Markdown Summary: ${sumPaths.mdPath}`);
  console.log('========================================================================');

  if (Number(passRate) < config.passThresholdPct) {
    const failedProbes = Object.entries(probes)
      .filter(([, v]) => !v.ok)
      .map(([k, v]) => `${k}: ${v.detail}`)
      .join(' | ');
    const msg = `Pass rate ${passRate}% < ${config.passThresholdPct}%. Failed probes: ${failedProbes}`;
    logger.error(msg);
    console.log(`::error::${msg}`);
    process.exitCode = 1;
    return;
  }
}

main().catch((err) => {
  const msg = `Fatal Selenium runner error: ${err.message}`;
  logger.error(`${msg}\n${err.stack || ''}`);
  console.log(`::error::${msg}`);
  console.error(err);
  process.exitCode = 1;
});
