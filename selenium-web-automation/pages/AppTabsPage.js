const BasePage = require('./BasePage');

class AppTabsPage extends BasePage {
  async verifyBrandAndStyles() {
    return this.driver.executeScript(`
      const root = document.body;
      const style = window.getComputedStyle(root);
      const inputs = document.querySelectorAll('input, textarea').length;
      const buttons = document.querySelectorAll('[role="button"], button, [tabindex]').length;
      return {
        bgColor: style.backgroundColor,
        fontFamily: style.fontFamily,
        inputs,
        buttons,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth
      };
    `);
  }

  async checkAccessibilityTree() {
    return this.driver.executeScript(`
      const imgs = Array.from(document.querySelectorAll('img'));
      const inputs = Array.from(document.querySelectorAll('input, textarea'));
      const buttons = Array.from(document.querySelectorAll('button, [role="button"]'));
      return {
        totalImages: imgs.length,
        totalInputs: inputs.length,
        inputsWithPlaceholderOrAria: inputs.filter(i => i.placeholder || i.getAttribute('aria-label')).length,
        interactiveCount: buttons.length,
        hasViewportMeta: Boolean(document.querySelector('meta[name="viewport"]')),
        htmlLang: document.documentElement.lang || 'en'
      };
    `);
  }

  async checkAssetsLoaded() {
    return this.driver.executeScript(`
      const scripts = Array.from(document.querySelectorAll('script[src]'));
      const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"]'));
      return {
        scriptCount: scripts.length,
        styleCount: styles.length,
        rootMounted: document.body.innerText.trim().length > 20
      };
    `);
  }
}

module.exports = AppTabsPage;

