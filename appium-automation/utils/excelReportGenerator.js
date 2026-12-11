const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const config = require('../config/appium.config');

function styleHeader(row) {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FF00E5B0' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  });
  row.height = 24;
}

function populateTestSheet(wb, name, rows) {
  const ws = wb.addWorksheet(name);
  ws.columns = [
    { header: 'Test ID', key: 'testId', width: 16 },
    { header: 'Module', key: 'module', width: 24 },
    { header: 'Test Name', key: 'testName', width: 48 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Execution Time', key: 'executionTime', width: 16 },
    { header: 'Preconditions', key: 'preconditions', width: 32 },
    { header: 'Test Steps', key: 'testSteps', width: 36 },
    { header: 'Test Data', key: 'testData', width: 24 },
    { header: 'Expected Result', key: 'expectedResult', width: 32 },
    { header: 'Actual Result', key: 'actualResult', width: 36 },
    { header: 'Pass/Fail', key: 'passFail', width: 12 },
  ];
  styleHeader(ws.getRow(1));

  for (const r of rows) {
    const row = ws.addRow({
      testId: r.testId,
      module: r.module,
      testName: r.testName,
      priority: r.priority,
      status: r.status,
      executionTime: `${r.executionTimeMs} ms`,
      preconditions: r.preconditions,
      testSteps: r.testSteps,
      testData: r.testData,
      expectedResult: r.expectedResult,
      actualResult: r.actualResult,
      passFail: r.status === 'PASS' ? 'Pass' : r.status === 'FAIL' ? 'Fail' : r.status,
    });
    const c = row.getCell('status');
    if (r.status === 'PASS') c.font = { bold: true, color: { argb: 'FF10B981' } };
    else if (r.status === 'FAIL') c.font = { bold: true, color: { argb: 'FFEF4444' } };
    else c.font = { bold: true, color: { argb: 'FFF59E0B' } };
  }
  return ws;
}

async function generateMobileExcelReports(results, meta) {
  fs.mkdirSync(config.paths.excelDir, { recursive: true });
  fs.mkdirSync(config.paths.localReportsDir, { recursive: true });

  const passed = results.filter((r) => r.status === 'PASS');
  const failed = results.filter((r) => r.status === 'FAIL');
  const skipped = results.filter((r) => r.status === 'SKIPPED' || r.status === 'BLOCKED');

  // Main 7-sheet workbook: Automation_Test_Report.xlsx
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Muta-Primer Android Appium E2E Framework';

  // Sheet 1..4
  populateTestSheet(wb, 'Executed Test Cases', results);
  populateTestSheet(wb, 'Passed Tests', passed);
  populateTestSheet(wb, 'Failed Tests', failed);
  populateTestSheet(wb, 'Skipped Tests', skipped);

  // Sheet 5: Execution Metrics
  const mWs = wb.addWorksheet('Execution Metrics');
  mWs.columns = [
    { header: 'Metric', key: 'metric', width: 28 },
    { header: 'Value', key: 'value', width: 42 },
  ];
  styleHeader(mWs.getRow(1));
  const metricPairs = [
    ['Build Number', meta.buildNumber],
    ['Execution Date', meta.timestamp],
    ['Git Commit', meta.commitSha],
    ['Branch', meta.branch],
    ['APK Version', meta.appVersion],
    ['Device', meta.deviceName],
    ['Android Version', meta.androidVersion],
    ['Total Test Cases', meta.total],
    ['Executed', meta.executed],
    ['Passed', meta.passed],
    ['Failed', meta.failed],
    ['Skipped / Blocked', meta.skipped],
    ['Pass Percentage', `${meta.passRate}%`],
    ['Fail Percentage', `${meta.failRate}%`],
    ['Execution Duration', `${meta.durationSec}s`],
  ];
  metricPairs.forEach(([metric, value]) => mWs.addRow({ metric, value }));

  // Sheet 6: Defect Summary
  const dWs = wb.addWorksheet('Defect Summary');
  dWs.columns = [
    { header: 'Test ID', key: 'testId', width: 16 },
    { header: 'Module', key: 'module', width: 24 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Failure Reason', key: 'failureReason', width: 48 },
    { header: 'Screenshot', key: 'screenshot', width: 32 },
  ];
  styleHeader(dWs.getRow(1));
  if (failed.length === 0) {
    dWs.addRow({ testId: 'N/A', module: 'All Modules', priority: 'Info', failureReason: 'No failures recorded', screenshot: '' });
  } else {
    failed.forEach((f) => dWs.addRow({
      testId: f.testId,
      module: f.module,
      priority: f.priority,
      failureReason: f.failureReason || f.actualResult,
      screenshot: f.screenshot || '',
    }));
  }

  // Sheet 7: Pass Rate Summary
  const pWs = wb.addWorksheet('Pass Rate Summary');
  pWs.columns = [
    { header: 'Module', key: 'module', width: 26 },
    { header: 'Total', key: 'total', width: 10 },
    { header: 'Passed', key: 'passed', width: 10 },
    { header: 'Failed', key: 'failed', width: 10 },
    { header: 'Skipped', key: 'skipped', width: 10 },
    { header: 'Pass Rate (%)', key: 'passRate', width: 16 },
  ];
  styleHeader(pWs.getRow(1));
  meta.moduleStats.forEach((m) => pWs.addRow(m));

  const mainPath = path.join(config.paths.excelDir, 'Automation_Test_Report.xlsx');
  await wb.xlsx.writeFile(mainPath);
  await wb.xlsx.writeFile(path.join(config.paths.localReportsDir, 'Automation_Test_Report.xlsx'));

  // Passed_Test_Cases.xlsx
  const pWb = new ExcelJS.Workbook();
  populateTestSheet(pWb, 'Passed Tests', passed);
  await pWb.xlsx.writeFile(path.join(config.paths.excelDir, 'Passed_Test_Cases.xlsx'));

  // Failed_Test_Cases.xlsx
  const fWb = new ExcelJS.Workbook();
  populateTestSheet(fWb, 'Failed Tests', failed);
  await fWb.xlsx.writeFile(path.join(config.paths.excelDir, 'Failed_Test_Cases.xlsx'));

  // Execution_Summary.xlsx
  const sWb = new ExcelJS.Workbook();
  const s1 = sWb.addWorksheet('Execution Metrics');
  s1.columns = [{ header: 'Metric', key: 'metric', width: 28 }, { header: 'Value', key: 'value', width: 42 }];
  styleHeader(s1.getRow(1));
  metricPairs.forEach(([metric, value]) => s1.addRow({ metric, value }));
  const s2 = sWb.addWorksheet('Pass Rate Summary');
  s2.columns = pWs.columns.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(s2.getRow(1));
  meta.moduleStats.forEach((m) => s2.addRow(m));
  await sWb.xlsx.writeFile(path.join(config.paths.excelDir, 'Execution_Summary.xlsx'));

  return mainPath;
}

module.exports = { generateMobileExcelReports };

