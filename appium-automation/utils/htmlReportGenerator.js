const fs = require('fs');
const path = require('path');
const config = require('../config/appium.config');

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function generateMobileHtmlAndSummary(results, meta) {
  fs.mkdirSync(config.paths.htmlDir, { recursive: true });
  fs.mkdirSync(config.paths.jsonDir, { recursive: true });
  fs.mkdirSync(config.paths.summaryDir, { recursive: true });
  fs.mkdirSync(config.paths.resourcesDir, { recursive: true });

  // Update execution history
  const histPath = path.join(config.paths.resourcesDir, 'history.json');
  let history = [];
  if (fs.existsSync(histPath)) {
    try {
      history = JSON.parse(fs.readFileSync(histPath, 'utf8'));
    } catch {
      history = [];
    }
  }
  history.push({
    buildNumber: meta.buildNumber,
    timestamp: meta.timestamp,
    total: meta.total,
    passed: meta.passed,
    failed: meta.failed,
    skipped: meta.skipped,
    passRate: meta.passRate,
    durationSec: meta.durationSec,
  });
  if (history.length > 50) history = history.slice(-50);
  fs.writeFileSync(histPath, JSON.stringify(history, null, 2), 'utf8');

  const bars = meta.moduleStats
    .map((m) => `<div class="bar-row"><div>${esc(m.module)} (${m.passed}/${m.total})</div><div class="bar-track"><div class="bar-fill" style="width:${m.passRate}%"></div></div><div>${m.passRate}%</div></div>`)
    .join('');

  const trendRows = history
    .slice(-10)
    .reverse()
    .map((h) => `<tr><td>${esc(h.buildNumber)}</td><td>${esc(h.timestamp)}</td><td>${h.total}</td><td>${h.passed}</td><td>${h.failed}</td><td>${h.passRate}%</td><td>${h.durationSec}s</td></tr>`)
    .join('');

  const caseRows = results
    .map((r) => `<tr><td><code>${esc(r.testId)}</code></td><td>${esc(r.module)}</td><td>${esc(r.testName)}</td><td>${esc(r.priority)}</td><td>${esc(r.status)}</td><td>${r.executionTimeMs} ms</td><td>${esc(r.actualResult)}</td></tr>`)
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Muta-Primer Android Appium E2E Report</title>
  <style>
    body{background:#0B111E;color:#E2E8F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;margin:0;padding:28px;}
    .wrap{max-width:1280px;margin:0 auto;}
    h1{color:#00E5B0;margin:0 0 6px;}
    .sub{color:#94A3B8;font-size:13px;margin-bottom:20px;}
    .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:20px;}
    .card{background:#131B2E;border:1px solid #1F2D47;border-radius:10px;padding:14px;}
    .card .k{font-size:11px;color:#94A3B8;text-transform:uppercase;}
    .card .v{font-size:22px;font-weight:700;color:#FFF;margin-top:4px;}
    .section{background:#131B2E;border:1px solid #1F2D47;border-radius:10px;padding:18px;margin-bottom:18px;}
    h2{color:#00E5B0;margin-top:0;font-size:16px;}
    .bar-row{display:grid;grid-template-columns:230px 1fr 55px;gap:10px;align-items:center;margin:6px 0;font-size:12px;}
    .bar-track{background:#0B111E;height:9px;border-radius:999px;overflow:hidden;}
    .bar-fill{background:#00E5B0;height:100%;}
    table{width:100%;border-collapse:collapse;font-size:12px;}
    th,td{border-bottom:1px solid #1F2D47;padding:8px;text-align:left;}
    th{color:#00E5B0;background:#0F172A;}
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Android Appium E2E Execution Report</h1>
    <div class="sub">Build #${esc(meta.buildNumber)} | Device: ${esc(meta.deviceName)} (Android ${esc(meta.androidVersion)}) | App v${esc(meta.appVersion)} | ${esc(meta.timestamp)}</div>
    <div class="grid">
      <div class="card"><div class="k">Total</div><div class="v">${meta.total}</div></div>
      <div class="card"><div class="k">Executed</div><div class="v">${meta.executed}</div></div>
      <div class="card"><div class="k">Passed</div><div class="v" style="color:#10B981">${meta.passed}</div></div>
      <div class="card"><div class="k">Failed</div><div class="v" style="color:#EF4444">${meta.failed}</div></div>
      <div class="card"><div class="k">Skipped</div><div class="v" style="color:#F59E0B">${meta.skipped}</div></div>
      <div class="card"><div class="k">Pass Rate</div><div class="v">${meta.passRate}%</div></div>
      <div class="card"><div class="k">Duration</div><div class="v">${meta.durationSec}s</div></div>
    </div>
    <div class="section"><h2>Module Coverage &amp; Pass Rates</h2>${bars}</div>
    <div class="section"><h2>Historical Trends (Recent Builds)</h2>
      <table><thead><tr><th>Build</th><th>Timestamp</th><th>Total</th><th>Passed</th><th>Failed</th><th>Pass %</th><th>Duration</th></tr></thead><tbody>${trendRows}</tbody></table>
    </div>
    <div class="section"><h2>All Test Cases (${results.length})</h2>
      <div style="max-height:520px;overflow:auto;">
        <table><thead><tr><th>Test ID</th><th>Module</th><th>Test Name</th><th>Priority</th><th>Status</th><th>Time</th><th>Actual Result</th></tr></thead><tbody>${caseRows}</tbody></table>
      </div>
    </div>
  </div>
</body>
</html>`;

  fs.writeFileSync(path.join(config.paths.htmlDir, 'execution-report.html'), html, 'utf8');
  fs.writeFileSync(path.join(config.paths.htmlDir, 'dashboard.html'), html, 'utf8');
  fs.writeFileSync(path.join(config.paths.htmlDir, 'trends.html'), html, 'utf8');
  fs.writeFileSync(path.join(config.paths.jsonDir, 'execution-results.json'), JSON.stringify({ meta, history, results }, null, 2), 'utf8');

  const md = `# Android Appium E2E Execution Summary

Build Number: ${meta.buildNumber}
Execution Date: ${meta.timestamp}
Git Commit: ${meta.commitSha}
Branch: ${meta.branch}

APK Version: ${meta.appVersion}

Device: ${meta.deviceName}
Android Version: ${meta.androidVersion}

## Execution Metrics

- Total Test Cases: ${meta.total}
- Executed: ${meta.executed}
- Passed: ${meta.passed}
- Failed: ${meta.failed}
- Skipped: ${meta.skipped}
- Pass Percentage: ${meta.passRate}%
- Fail Percentage: ${meta.failRate}%
- Execution Duration: ${meta.durationSec}s
`;
  fs.writeFileSync(path.join(config.paths.summaryDir, 'summary.md'), md, 'utf8');
}

module.exports = { generateMobileHtmlAndSummary };

