const config = require('../config/appium.config');

class BaseMobilePage {
  constructor(driver) {
    this.driver = driver;
  }

  async findByText(text) {
    return this.driver.$(`//*[contains(@text,"${text}") or contains(@content-desc,"${text}")]`);
  }

  async findEditTexts() {
    return this.driver.$$('//android.widget.EditText');
  }

  async findEditText(index = 0) {
    return this.driver.$(`android=new UiSelector().className("android.widget.EditText").instance(${index})`);
  }

  async waitVisible(el, timeout = config.explicitWaitMs) {
    await el.waitForDisplayed({ timeout });
    return el;
  }

  async hideKeyboardSafe() {
    try {
      await this.driver.hideKeyboard();
      await this.driver.pause(300);
    } catch {
      // Keyboard already hidden
    }
  }

  async tapText(text) {
    const el = await this.findByText(text);
    await this.waitVisible(el);
    await el.click();
  }

  async typeInEditText(index, value) {
    const el = await this.findEditText(index);
    await this.waitVisible(el);
    await el.click();
    try { await el.clearValue(); } catch {}
    await el.setValue(value);
  }

  async isTextDisplayed(text, timeout = 5000) {
    const deadline = Date.now() + timeout;
    const xpath = `//*[contains(@text,"${text}") or contains(@content-desc,"${text}")]`;
    while (Date.now() <= deadline) {
      try {
        const els = await this.driver.$$(xpath);
        for (const el of els) {
          if (await el.isDisplayed().catch(() => false)) {
            return true;
          }
        }
      } catch {
        // Retry until deadline cleanly
      }
      if (Date.now() >= deadline) break;
      await this.driver.pause(350);
    }
    return false;
  }

  async getCurrentPackage() {
    return this.driver.getCurrentPackage();
  }

  async getWindowSize() {
    return this.driver.getWindowRect();
  }

  async getPageSource() {
    return this.driver.getPageSource();
  }
}

module.exports = BaseMobilePage;
