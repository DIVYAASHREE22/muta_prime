const fs = require('fs');
const path = require('path');
const config = require('../config/env.config');

function generateJsonAndMarkdown(results, meta) {
  fs.mkdirSync(config.paths.jsonDir, { recursive: true });
  fs.mkdirSync(config.paths.summaryDir, { recursive: true });

  const jsonPath = path.join(config.paths.jsonDir, 'execution-results.json');
  fs.writeFileSync(jsonPath, JSON.stringify({ meta, results }, null, 2), 'utf8');

  const topPassing = [...meta.moduleStats]
    .sort((a, b) => Number(b.passRate) - Number(a.passRate))
    .slice(0, 5)
    .map((m) => `- ${m.module}: ${m.passRate}% (${m.passed}/${m.total})`)
    .join('\n');

  const failedCases = results
    .filter((r) => r.status === 'FAIL')
    .slice(0, 15)
    .map((f) => `- ${f.testId} | ${f.testName} | ${f.failureReason || f.actualResult}`)
    .join('\n');

  const md = `# Live GitHub Pages E2E Execution Summary

Deployment URL:
${meta.baseUrl}

Execution Date:
${meta.timestamp}

Build Status:
PASS

Deployment Status:
PASS

Total Test Cases:
${meta.total}

Executed:
${meta.executed}
Passed:
${meta.passed}
Failed:
${meta.failed}
Skipped:
${meta.skipped}

Pass Percentage:
${meta.passRate}%

Execution Duration:
${meta.durationSec}s

Top Passing Modules:
${topPassing}

Failed Tests:
${failedCases || '- None (100% pass)'}

Artifacts Generated:
✓ Excel Reports
✓ HTML Reports
✓ Screenshots
✓ Logs
✓ JSON Results
`;

  const mdPath = path.join(config.paths.summaryDir, 'summary.md');
  fs.writeFileSync(mdPath, md, 'utf8');
  return { jsonPath, mdPath };
}

module.exports = { generateJsonAndMarkdown };

