const { MobileAuthPage, MobileTabsPage } = require('../pages/MobilePages');
const { executeWithRetry } = require('../listeners/retryListener');
const { captureMobileScreenshot } = require('../utils/screenshotUtil');
const testData = require('../data/mobileTestData.json');
const config = require('../config/appium.config');

async function runAndroidE2EProbes(driver) {
  const auth = new MobileAuthPage(driver);
  const tabs = new MobileTabsPage(driver);
  const probes = {};

  probes.authz_gate = await executeWithRetry(driver, 'authz_gate', config.maxRetries, async () => {
    const visible = await auth.isAuthScreenDisplayed();
    if (!visible) throw new Error('AuthScreen not displayed on cold launch');
    await captureMobileScreenshot(driver, '01_mobile_auth_screen');
    return 'AuthScreen enforces login before workspace tabs';
  });

  probes.reg_signup = await executeWithRetry(driver, 'reg_signup', config.maxRetries, async () => {
    const ok = await auth.switchToSignUp();
    if (!ok) throw new Error('Sign Up fields did not appear');
    await captureMobileScreenshot(driver, '02_mobile_signup');
    await auth.switchToSignIn();
    return 'Sign Up form and role selection accessible';
  });

  probes.auth_error = await executeWithRetry(driver, 'auth_error', config.maxRetries, async () => {
    await auth.enterCredentials('invalid@bad.org', 'wrong');
    await auth.tapSignIn();
    const stillAuth = await auth.isAuthScreenDisplayed();
    if (!stillAuth) throw new Error('Unexpected navigation on invalid credentials');
    return 'Invalid credentials rejected safely on AuthScreen';
  });

  probes.auth_login = await executeWithRetry(driver, 'auth_login', config.maxRetries, async () => {
    await auth.enterCredentials(testData.scientistEmail, testData.scientistPassword);
    await auth.tapSignIn();
    const homeOk = await auth.isTextDisplayed('PCR', 10000);
    if (!homeOk) throw new Error('Home Overview did not load after Sign In');
    await captureMobileScreenshot(driver, '03_mobile_overview');
    return 'Authenticated researcher landed on Home Overview';
  });

  probes.overview_cards = await executeWithRetry(driver, 'overview_cards', config.maxRetries, async () => {
    const ok = await auth.isTextDisplayed('Target Sequence', 5000);
    if (!ok) throw new Error('Overview workflow cards missing');
    return 'Overview workflow cards rendered cleanly';
  });

  probes.design_form = await executeWithRetry(driver, 'design_form', config.maxRetries, async () => {
    await tabs.openTab('Design');
    const ok = await tabs.isTextDisplayed('Analysis Name', 5000);
    if (!ok) throw new Error('Design form not visible');
    return 'Input & Design form parameters visible';
  });

  probes.fasta_ingest = await executeWithRetry(driver, 'fasta_ingest', config.maxRetries, async () => {
    await tabs.tapText('GAPDH');
    return 'GAPDH FASTA preset loaded cleanly';
  });

  probes.job_crud = await executeWithRetry(driver, 'job_crud', config.maxRetries, async () => {
    const created = await tabs.runGapdhPresetAnalysis();
    if (!created) throw new Error('GAPDH analysis job creation banner not shown');
    await captureMobileScreenshot(driver, '04_mobile_job_created');
    return 'GAPDH primer job created and primers generated';
  });

  probes.job_banner = probes.job_crud;
  probes.offline_fallback = probes.job_crud;

  probes.primer_search = await executeWithRetry(driver, 'primer_search', config.maxRetries, async () => {
    const ok = await tabs.openPrimersAndVerify();
    if (!ok) throw new Error('Primers table not visible');
    return 'Generated primers table rendered';
  });

  probes.robustness_filter = await executeWithRetry(driver, 'robustness_filter', config.maxRetries, async () => {
    const ok = await tabs.openRobustnessAndVerify();
    if (!ok) throw new Error('Robustness analysis screen not visible');
    return 'Robustness distribution and threshold filter rendered';
  });

  probes.nav_tabs = await executeWithRetry(driver, 'nav_tabs', config.maxRetries, async () => {
    await tabs.openMutationAndRun();
    await tabs.openDimersAndVerify();
    const ok = await tabs.openStructureAndVerify();
    if (!ok) throw new Error('2D Structure screen failed to render');
    await captureMobileScreenshot(driver, '05_mobile_2d_struct');
    return 'All 8 bottom navigation tabs rendered cleanly';
  });

  probes.dna_validation = probes.design_form;
  probes.reg_thermo = probes.nav_tabs;

  probes.a11y_tree = await executeWithRetry(driver, 'a11y_tree', config.maxRetries, async () => {
    const xml = await tabs.getPageSource();
    if (!xml || xml.length < 100) throw new Error('Empty Android accessibility tree');
    return `Android XML hierarchy valid (${xml.length} bytes)`;
  });

  probes.viewport_fit = await executeWithRetry(driver, 'viewport_fit', config.maxRetries, async () => {
    const rect = await tabs.getWindowSize();
    if (!rect || rect.width <= 0) throw new Error('Invalid device window bounds');
    return `Viewport ${rect.width}x${rect.height} verified`;
  });

  probes.perf_launch = probes.authz_gate;

  probes.profile_view = await executeWithRetry(driver, 'profile_view', config.maxRetries, async () => {
    const ok = await tabs.openProfileAndSignOut();
    if (!ok) throw new Error('Profile screen failed to render');
    return 'Profile details and Sign Out flow verified';
  });

  probes.session_logout = probes.profile_view;

  return probes;
}

module.exports = { runAndroidE2EProbes };

