const config = require('../config/appium.config');

class BaseMobilePage {
  constructor(driver) {
    this.driver = driver;
  }

  async findByText(text) {
    return this.driver.$(`android=new UiSelector().textContains("${text}")`);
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
    await el.clearValue();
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

  async getWindowSize() {
    return this.driver.getWindowRect();
  }

  async getPageSource() {
    return this.driver.getPageSource();
  }
}

module.exports = BaseMobilePage;

