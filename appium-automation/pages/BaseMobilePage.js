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
    try {
      const el = await this.findByText(text);
      await el.waitForDisplayed({ timeout });
      return true;
    } catch {
      return false;
    }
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
