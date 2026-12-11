const { By, until } = require('selenium-webdriver');
const config = require('../config/env.config');

class BasePage {
  constructor(driver) {
    this.driver = driver;
  }

  async open(subPath = '') {
    const target = subPath ? `${config.baseUrl}${subPath.replace(/^\/+/, '')}` : config.baseUrl;
    await this.driver.get(target);
    await this.waitForDocumentReady();
  }

  async waitForDocumentReady() {
    await this.driver.wait(async () => {
      const state = await this.driver.executeScript('return document.readyState');
      return state === 'complete';
    }, config.explicitWaitMs);
    await this.driver.wait(async () => {
      const len = await this.driver.executeScript(
        'return document.body && document.body.innerText ? document.body.innerText.trim().length : 0'
      );
      return len > 0;
    }, config.explicitWaitMs);
  }

  async waitForVisible(locator, timeoutMs = config.explicitWaitMs) {
    const el = await this.driver.wait(until.elementLocated(locator), timeoutMs);
    await this.driver.wait(until.elementIsVisible(el), timeoutMs);
    return el;
  }

  async waitForTextPresent(text, timeoutMs = config.explicitWaitMs) {
    await this.driver.wait(async () => {
      const bodyText = await this.driver.executeScript('return document.body ? document.body.innerText : ""');
      return bodyText.includes(text);
    }, timeoutMs);
  }

  async getBodyText() {
    return this.driver.executeScript('return document.body ? document.body.innerText : ""');
  }

  async clickByText(text) {
    const clicked = await this.driver.executeScript(
      `
      const target = arguments[0];
      const nodes = Array.from(document.querySelectorAll('div, button, a, span'));
      for (const n of nodes) {
        const txt = (n.innerText || '').trim();
        if (txt === target || txt.includes(target)) {
          const style = window.getComputedStyle(n);
          if (style.cursor === 'pointer' || n.tagName === 'BUTTON' || n.tagName === 'A' || n.getAttribute('role') === 'button' || n.getAttribute('role') === 'tab') {
            n.click();
            return true;
          }
        }
      }
      for (const n of nodes) {
        if ((n.innerText || '').trim() === target) {
          n.click();
          return true;
        }
      }
      return false;
      `,
      text
    );
    return clicked;
  }

  async setInputByPlaceholder(placeholder, value) {
    const el = await this.waitForVisible(By.css(`input[placeholder="${placeholder}"], textarea[placeholder="${placeholder}"]`));
    await el.clear();
    await el.sendKeys(value);
    return el;
  }

  async getTitle() {
    return this.driver.getTitle();
  }

  async getPerformanceMetrics() {
    return this.driver.executeScript(`
      const nav = performance.getEntriesByType('navigation')[0];
      const res = performance.getEntriesByType('resource');
      return {
        domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
        loadEventMs: nav ? Math.round(nav.loadEventEnd) : 0,
        resourceCount: res.length,
        hasRoot: Boolean(document.getElementById('root') || document.body.children.length > 0)
      };
    `);
  }

  async setViewport(width, height) {
    await this.driver.manage().window().setRect({ width, height });
  }
}

module.exports = BasePage;

