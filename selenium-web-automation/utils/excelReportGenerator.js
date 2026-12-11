const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const config = require('../config/env.config');

function styleHeaderRow(row, fillColor = 'FF0F172A', fontColor = 'FF00E5B0') {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: fontColor }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillColor } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF334155' } },
      bottom: { style: 'thin', color: { argb: 'FF334155' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });
  row.height = 24;
}

function addTestRowsSheet(wb, sheetName, rows) {
  const ws = wb.addWorksheet(sheetName);
  ws.columns = [
    { header: 'Test ID', key: 'testId', width: 16 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Test Name', key: 'testName', width: 48 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Execution Time (ms)', key: 'executionTimeMs', width: 20 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Preconditions', key: 'preconditions', width: 32 },
    { header: 'Test Steps', key: 'testSteps', width: 36 },
    { header: 'Expected Result', key: 'expectedResult', width: 32 },
    { header: 'Actual Result', key: 'actualResult', width: 36 },
    { header: 'Failure Reason', key: 'failureReason', width: 32 },
  ];
  styleHeaderRow(ws.getRow(1));

  for (const r of rows) {
    const row = ws.addRow({
      testId: r.testId,
      module: r.module,
      testName: r.testName,
      status: r.status,
      executionTimeMs: r.executionTimeMs,
      priority: r.priority,
      preconditions: r.preconditions,
      testSteps: r.testSteps,
      expectedResult: r.expectedResult,
      actualResult: r.actualResult,
      failureReason: r.failureReason || '',
    });
    const statusCell = row.getCell('status');
    if (r.status === 'PASS') {
      statusCell.font = { bold: true, color: { argb: 'FF10B981' } };
    } else if (r.status === 'FAIL') {
      statusCell.font = { bold: true, color: { argb: 'FFEF4444' } };
    } else {
      statusCell.font = { bold: true, color: { argb: 'FFF59E0B' } };
    }
  }
  return ws;
}

async function generateExcelReports(results, meta) {
  fs.mkdirSync(config.paths.excelDir, { recursive: true });
  fs.mkdirSync(config.paths.localReportsDir, { recursive: true });

  const passed = results.filter((r) => r.status === 'PASS');
  const failed = results.filter((r) => r.status === 'FAIL');
  const skipped = results.filter((r) => r.status === 'SKIPPED' || r.status === 'BLOCKED');

  // 1. Main Automation_Test_Report.xlsx (6 sheets)
  const mainWb = new ExcelJS.Workbook();
  mainWb.creator = 'Muta-Primer Selenium QA Framework';
  mainWb.created = new Date();

  addTestRowsSheet(mainWb, 'Executed Test Cases', results);
  addTestRowsSheet(mainWb, 'Passed Tests', passed);
  addTestRowsSheet(mainWb, 'Failed Tests', failed);
  addTestRowsSheet(mainWb, 'Skipped Tests', skipped);

  // Sheet 5: Execution Metrics
  const metricsWs = mainWb.addWorksheet('Execution Metrics');
  metricsWs.columns = [
    { header: 'Metric', key: 'metric', width: 30 },
    { header: 'Value', key: 'value', width: 42 },
  ];
  styleHeaderRow(metricsWs.getRow(1));
  const metricRows = [
    ['Target Live URL', meta.baseUrl],
    ['Build Number', meta.buildNumber],
    ['Git Commit', meta.commitSha],
    ['Branch', meta.branch],
    ['Total Test Cases', meta.total],
    ['Executed', meta.executed],
    ['Passed', meta.passed],
    ['Failed', meta.failed],
    ['Skipped / Blocked', meta.skipped],
    ['Pass Percentage', `${meta.passRate}%`],
    ['Total Duration (sec)', meta.durationSec],
    ['Executed At (UTC)', meta.timestamp],
  ];
  metricRows.forEach(([metric, value]) => metricsWs.addRow({ metric, value }));

  // Sheet 6: Defect Summary (Module breakdown + failed summary)
  const defectWs = mainWb.addWorksheet('Defect Summary');
  defectWs.columns = [
    { header: 'Module', key: 'module', width: 26 },
    { header: 'Total', key: 'total', width: 12 },
    { header: 'Passed', key: 'passed', width: 12 },
    { header: 'Failed', key: 'failed', width: 12 },
    { header: 'Skipped', key: 'skipped', width: 12 },
    { header: 'Pass Rate (%)', key: 'passRate', width: 16 },
  ];
  styleHeaderRow(defectWs.getRow(1));
  for (const mod of meta.moduleStats) {
    defectWs.addRow(mod);
  }

  const mainPath = path.join(config.paths.excelDir, 'Automation_Test_Report.xlsx');
  await mainWb.xlsx.writeFile(mainPath);
  await mainWb.xlsx.writeFile(path.join(config.paths.localReportsDir, 'Automation_Test_Report.xlsx'));

  // 2. Passed_Test_Cases.xlsx
  const passWb = new ExcelJS.Workbook();
  addTestRowsSheet(passWb, 'Passed Tests', passed);
  await passWb.xlsx.writeFile(path.join(config.paths.excelDir, 'Passed_Test_Cases.xlsx'));

  // 3. Failed_Test_Cases.xlsx
  const failWb = new ExcelJS.Workbook();
  addTestRowsSheet(failWb, 'Failed Tests', failed);
  await failWb.xlsx.writeFile(path.join(config.paths.excelDir, 'Failed_Test_Cases.xlsx'));

  // 4. Summary_Report.xlsx
  const sumWb = new ExcelJS.Workbook();
  const s1 = sumWb.addWorksheet('Summary');
  s1.columns = [
    { header: 'Metric', key: 'metric', width: 30 },
    { header: 'Value', key: 'value', width: 42 },
  ];
  styleHeaderRow(s1.getRow(1));
  metricRows.forEach(([metric, value]) => s1.addRow({ metric, value }));
  const s2 = sumWb.addWorksheet('Module Breakdown');
  s2.columns = defectWs.columns.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeaderRow(s2.getRow(1));
  meta.moduleStats.forEach((m) => s2.addRow(m));
  await sumWb.xlsx.writeFile(path.join(config.paths.excelDir, 'Summary_Report.xlsx'));

  return {
    mainPath,
    passedPath: path.join(config.paths.excelDir, 'Passed_Test_Cases.xlsx'),
    failedPath: path.join(config.paths.excelDir, 'Failed_Test_Cases.xlsx'),
    summaryPath: path.join(config.paths.excelDir, 'Summary_Report.xlsx'),
  };
}

module.exports = { generateExcelReports };

