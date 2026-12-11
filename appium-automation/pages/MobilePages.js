const BaseMobilePage = require('./BaseMobilePage');

class MobileAuthPage extends BaseMobilePage {
  async isAuthScreenDisplayed() {
    const pkg = await this.getCurrentPackage();
    if (pkg && pkg.includes('muta_prime')) {
      const hasBrand = (await this.isTextDisplayed('Muta', 8000)) || (await this.isTextDisplayed('Sign In', 5000)) || (await this.isTextDisplayed('Login', 5000));
      if (hasBrand) return true;
      const edits = await this.findEditTexts();
      return edits.length >= 1;
    }
    return false;
  }

  async switchToSignUp() {
    if (await this.isTextDisplayed('Create Account', 3000)) {
      await this.tapText('Create Account');
      return true;
    }
    if (await this.isTextDisplayed('Sign Up', 3000)) {
      await this.tapText('Sign Up');
      return true;
    }
    if (await this.isTextDisplayed('Register', 3000)) {
      await this.tapText('Register');
      return true;
    }
    return false;
  }

  async switchToSignIn() {
    if (await this.isTextDisplayed('Sign In', 3000)) {
      await this.tapText('Sign In');
    } else if (await this.isTextDisplayed('Login', 3000)) {
      await this.tapText('Login');
    }
  }

  async enterCredentials(email, password) {
    const edits = await this.findEditTexts();
    if (edits.length >= 2) {
      await this.typeInEditText(0, email);
      await this.typeInEditText(1, password);
      return true;
    }
    return false;
  }

  async tapSignIn() {
    await this.hideKeyboardSafe();
    if (await this.isTextDisplayed('Sign In', 4000)) {
      await this.tapText('Sign In');
    } else if (await this.isTextDisplayed('Welcome back', 1000) === false && await this.isTextDisplayed('Login', 2000)) {
      await this.tapText('Login');
    }
  }
}

class MobileTabsPage extends BaseMobilePage {
  async openTab(tabLabel) {
    await this.tapText(tabLabel);
  }
}

module.exports = { MobileAuthPage, MobileTabsPage };
