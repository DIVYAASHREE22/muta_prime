# Muta-Primer Android Appium E2E Automation Framework

Enterprise **Appium 2 + WebdriverIO + ExcelJS** mobile automation suite for Muta-Primer Android (`app-release.apk`) with **530 test cases** across 20 modules, 7-sheet Excel reporting, HTML trend dashboards, screenshots, logcat capture, and GitHub Actions + GitHub Pages CI/CD.

## Folder Structure

```text
appium-automation/
├── config/appium.config.js          # Appium & Android UiAutomator2 capabilities
├── drivers/androidDriverFactory.js  # WebdriverIO session + adb logcat capture
├── pages/                           # Page Object Model (BaseMobilePage, MobilePages)
├── data/                            # mobileTestCatalog.js (530 cases) & mobileTestData.json
├── listeners/retryListener.js       # Retry wrapper + failure screenshot/logcat capture
├── tests/mobileE2ESuite.js          # Appium E2E test executors
├── runners/testRunner.js            # Main runner & report orchestrator
├── utils/                           # Excel (7 sheets), HTML/trends, logger, screenshots
├── resources/history.json           # Historical build trend store
└── Test Results/                    # Excel/, HTML/, JSON/, Screenshots/, Logs/, Summary/
```

## Local Execution (With Android Emulator + Appium 2)

```bash
npm install -g appium
appium driver install uiautomator2
appium --port 4723

cd appium-automation
npm install
npm test
```

To verify the 530-case catalog and generate baseline Excel/HTML templates without an emulator attached:

```bash
npm run report:generate
```

## CI/CD Execution

Configured in `.github/workflows/android-e2e.yml`:
- Boots Android Emulator (API 34) via `reactivecircus/android-emulator-runner@v2`
- Installs APK (`app-release.apk` or Gradle build) and starts Appium 2
- Runs all 530 Appium E2E test cases
- Generates 7-sheet Excel reports, HTML/trend reports, JSON, and Markdown summary
- Uploads artifacts (30-day retention) and deploys reports to GitHub Pages (`reports/latest/` and `reports/history/build-<N>/`)

