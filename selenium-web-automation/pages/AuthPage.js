const { By } = require('selenium-webdriver');
const BasePage = require('./BasePage');

class AuthPage extends BasePage {
  async isLoaded() {
    await this.waitForTextPresent('Muta-Primer');
    const text = await this.getBodyText();
    return text.includes('Sign In') || text.includes('Create Account');
  }

  async switchToSignUp() {
    const ok = await this.clickByText('Create a new account');
    if (!ok) {
      await this.clickByText('Sign Up');
    }
    await this.waitForTextPresent('Create Account');
  }

  async switchToSignIn() {
    const ok = await this.clickByText('Sign In');
    return ok;
  }

  async getInputCount() {
    const inputs = await this.driver.findElements(By.css('input'));
    return inputs.length;
  }

  async enterEmail(email) {
    const inputs = await this.driver.findElements(By.css('input'));
    for (const inp of inputs) {
      const ph = (await inp.getAttribute('placeholder')) || '';
      const tp = (await inp.getAttribute('type')) || '';
      if (ph.toLowerCase().includes('email') || ph.includes('@') || tp === 'email') {
        await inp.clear();
        await inp.sendKeys(email);
        return true;
      }
    }
    return false;
  }

  async enterPassword(password) {
    const inputs = await this.driver.findElements(By.css('input[type="password"], input[placeholder*="•"]'));
    if (inputs.length > 0) {
      await inputs[0].clear();
      await inputs[0].sendKeys(password);
      return true;
    }
    return false;
  }

  async submitForm() {
    const text = await this.getBodyText();
    if (text.includes('Create Account') && text.includes('Confirm Password')) {
      return this.clickByText('Create Account');
    }
    return this.clickByText('Sign In');
  }

  async hasGoogleButton() {
    const text = await this.getBodyText();
    return text.toLowerCase().includes('google');
  }
}

module.exports = AuthPage;
