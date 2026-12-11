# Muta-Primer Selenium Web E2E Automation (Node.js)

Enterprise Node.js **Selenium WebDriver** + **Headless Chrome** + **ExcelJS** automation framework executing **460 structured E2E test cases** across 14 modules against the **LIVE deployed application** (`BASE_URL`).

> **Policy**: Localhost URLs are explicitly blocked in `config/env.config.js`. Tests run exclusively against the live GitHub Pages or Vercel deployment URL.

## Folder Structure

```text
selenium-web-automation/
├── config/env.config.js            # BASE_URL resolver & policy guard
├── drivers/chromeDriverFactory.js  # Headless Chrome + console log capture
├── pages/                          # Page Object Model (BasePage, AuthPage, AppTabsPage)
├── data/                           # testCasesCatalog.js (460 cases) & testData.json
├── utils/                          # logger, screenshotUtil, excelReportGenerator, htmlReportGenerator, summaryGenerator
├── tests/runAllTests.js            # Main Selenium E2E runner
└── Test Results/                   # Excel/, HTML/, JSON/, Screenshots/, Logs/, Summary/
```

## Local Execution (Against Live URL)

```bash
cd selenium-web-automation
npm install
BASE_URL=https://muta-primer-mobile.vercel.app npm test
```

## CI/CD Execution

Managed automatically by `.github/workflows/deploy-and-test.yml` on every `push` and `pull_request`:
1. Exports Expo web bundle (`npx expo export --platform web`)
2. Deploys to GitHub Pages
3. Verifies HTTP 200 and JS/CSS asset availability
4. Executes all 460 Selenium E2E test cases against `https://<username>.github.io/<repo>/`
5. Generates 4 Excel workbooks, HTML reports, JSON results, screenshots, and Markdown summary
6. Uploads artifacts (30-day retention) and publishes GitHub Actions Summary

