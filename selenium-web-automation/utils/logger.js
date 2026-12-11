const fs = require('fs');
const path = require('path');
const config = require('../config/env.config');

class Logger {
  constructor() {
    fs.mkdirSync(config.paths.logsDir, { recursive: true });
    fs.mkdirSync(config.paths.localLogsDir, { recursive: true });
    this.logFile = path.join(config.paths.logsDir, 'selenium-execution.log');
    this.localLogFile = path.join(config.paths.localLogsDir, 'selenium-execution.log');
    fs.writeFileSync(this.logFile, `=== Muta-Primer Selenium Execution Log (${new Date().toISOString()}) ===\n`, 'utf8');
    fs.writeFileSync(this.localLogFile, `=== Muta-Primer Selenium Execution Log (${new Date().toISOString()}) ===\n`, 'utf8');
  }

  write(level, msg) {
    const line = `[${new Date().toISOString()}] [${level}] ${msg}\n`;
    fs.appendFileSync(this.logFile, line, 'utf8');
    fs.appendFileSync(this.localLogFile, line, 'utf8');
  }

  info(msg) {
    this.write('INFO', msg);
  }

  warn(msg) {
    this.write('WARN', msg);
  }

  error(msg) {
    this.write('ERROR', msg);
  }
}

module.exports = new Logger();

