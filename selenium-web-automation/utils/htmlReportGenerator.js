const fs = require('fs');
const path = require('path');
const config = require('../config/env.config');

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateHtmlReports(results, meta) {
  fs.mkdirSync(config.paths.htmlDir, { recursive: true });
  fs.mkdirSync(config.paths.localReportsDir, { recursive: true });

  const failedRows = results.filter((r) => r.status === 'FAIL');
  const screenshots = fs.existsSync(config.paths.screenshotsDir)
    ? fs.readdirSync(config.paths.screenshotsDir).filter((f) => f.endsWith('.png'))
    : [];

  const moduleBars = meta.moduleStats
    .map((m) => {
      const pct = Number(m.passRate);
      const barColor = pct >= 95 ? '#10B981' : pct >= 80 ? '#F59E0B' : '#EF4444';
      return `
      <div class="bar-row">
        <div class="bar-label">${escHtml(m.module)} (${m.passed}/${m.total})</div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${barColor}"></div></div>
        <div class="bar-pct">${pct}%</div>
      </div>`;
    })
    .join('');

  const tableRows = results
    .slice(0, 500)
    .map((r) => {
      const badgeClass = r.status === 'PASS' ? 'badge-pass' : r.status === 'FAIL' ? 'badge-fail' : 'badge-skip';
      return `<tr>
        <td><code>${escHtml(r.testId)}</code></td>
        <td>${escHtml(r.module)}</td>
        <td>${escHtml(r.testName)}</td>
        <td>${escHtml(r.priority)}</td>
        <td><span class="badge ${badgeClass}">${escHtml(r.status)}</span></td>
        <td>${r.executionTimeMs} ms</td>
        <td>${escHtml(r.actualResult)}</td>
      </tr>`;
    })
    .join('');

  const failureSection =
    failedRows.length === 0
      ? '<p class="ok-note">Zero failed test cases detected across all 14 modules.</p>'
      : failedRows
          .map(
            (f) => `<div class="fail-card">
              <strong>${escHtml(f.testId)} — ${escHtml(f.testName)}</strong>
              <div>Module: ${escHtml(f.module)} | Reason: ${escHtml(f.failureReason || f.actualResult)}</div>
              ${f.screenshot ? `<div class="shot-ref">Screenshot: ${escHtml(f.screenshot)}</div>` : ''}
            </div>`
          )
          .join('');

  const shotGallery = screenshots
    .slice(0, 8)
    .map(
      (s) => `<div class="shot-item">
        <img src="../Screenshots/${encodeURIComponent(s)}" alt="${escHtml(s)}" />
        <div class="shot-cap">${escHtml(s)}</div>
      </div>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Muta-Primer Selenium E2E Execution Report</title>
  <style>
    body { background:#0B111E; color:#E2E8F0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; margin:0; padding:28px; }
    .wrap { max-width:1280px; margin:0 auto; }
    h1 { color:#00E5B0; margin:0 0 6px; font-size:26px; }
    .sub { color:#94A3B8; font-size:13px; margin-bottom:24px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:14px; margin-bottom:24px; }
    .card { background:#131B2E; border:1px solid #1F2D47; border-radius:12px; padding:16px; }
    .card .k { font-size:12px; color:#94A3B8; text-transform:uppercase; }
    .card .v { font-size:26px; font-weight:700; margin-top:6px; color:#FFF; }
    .pass { color:#10B981 !important; }
    .fail { color:#EF4444 !important; }
    .section { background:#131B2E; border:1px solid #1F2D47; border-radius:12px; padding:20px; margin-bottom:20px; }
    .section h2 { margin-top:0; font-size:17px; color:#00E5B0; }
    .bar-row { display:grid; grid-template-columns:240px 1fr 60px; align-items:center; gap:12px; margin:8px 0; font-size:13px; }
    .bar-track { background:#0B111E; border-radius:999px; height:10px; overflow:hidden; }
    .bar-fill { height:100%; border-radius:999px; }
    table { width:100%; border-collapse:collapse; font-size:12px; }
    th, td { border-bottom:1px solid #1F2D47; padding:9px 8px; text-align:left; vertical-align:top; }
    th { color:#00E5B0; background:#0F172A; position:sticky; top:0; }
    .badge { padding:2px 8px; border-radius:999px; font-weight:700; font-size:11px; }
    .badge-pass { background:rgba(16,185,129,0.18); color:#34D399; }
    .badge-fail { background:rgba(239,68,68,0.18); color:#F87171; }
    .badge-skip { background:rgba(245,158,11,0.18); color:#FBBF24; }
    .shots { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:14px; }
    .shot-item { background:#0B111E; border:1px solid #1F2D47; border-radius:8px; padding:8px; }
    .shot-item img { width:100%; border-radius:6px; }
    .shot-cap { font-size:11px; color:#94A3B8; margin-top:6px; word-break:break-all; }
    .fail-card { background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.3); padding:12px; border-radius:8px; margin-bottom:10px; }
    .ok-note { color:#34D399; font-weight:600; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Muta-Primer Live Web Selenium E2E Report</h1>
    <div class="sub">Target URL: <strong>${escHtml(meta.baseUrl)}</strong> | Build: ${escHtml(meta.buildNumber)} | Timestamp: ${escHtml(meta.timestamp)}</div>

    <div class="grid">
      <div class="card"><div class="k">Total Tests</div><div class="v">${meta.total}</div></div>
      <div class="card"><div class="k">Passed</div><div class="v pass">${meta.passed}</div></div>
      <div class="card"><div class="k">Failed</div><div class="v fail">${meta.failed}</div></div>
      <div class="card"><div class="k">Skipped</div><div class="v">${meta.skipped}</div></div>
      <div class="card"><div class="k">Success Rate</div><div class="v pass">${meta.passRate}%</div></div>
      <div class="card"><div class="k">Duration</div><div class="v">${meta.durationSec}s</div></div>
    </div>

    <div class="section">
      <h2>Module Pass Rate Breakdown &amp; Trend</h2>
      ${moduleBars}
    </div>

    <div class="section">
      <h2>Failure Details</h2>
      ${failureSection}
    </div>

    <div class="section">
      <h2>Captured Live Screenshots</h2>
      <div class="shots">${shotGallery || '<p>No screenshots captured.</p>'}</div>
    </div>

    <div class="section">
      <h2>Executed Test Cases (${results.length})</h2>
      <div style="max-height:540px;overflow:auto;">
        <table>
          <thead><tr><th>Test ID</th><th>Module</th><th>Test Name</th><th>Priority</th><th>Status</th><th>Time</th><th>Actual Result</th></tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
    </div>
  </div>
</body>
</html>`;

  const execReportPath = path.join(config.paths.htmlDir, 'execution-report.html');
  const dashPath = path.join(config.paths.htmlDir, 'dashboard.html');
  fs.writeFileSync(execReportPath, html, 'utf8');
  fs.writeFileSync(dashPath, html, 'utf8');
  fs.writeFileSync(path.join(config.paths.localReportsDir, 'execution-report.html'), html, 'utf8');
  return { execReportPath, dashPath };
}

module.exports = { generateHtmlReports };

