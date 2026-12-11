const BaseMobilePage = require('./BaseMobilePage');

class MobileAuthPage extends BaseMobilePage {
  async isAuthScreenDisplayed() {
    return this.isTextDisplayed('Muta-Primer', 10000);
  }

  async switchToSignUp() {
    await this.tapText('Create a new account');
    return this.isTextDisplayed('Confirm Password', 5000);
  }

  async switchToSignIn() {
    await this.tapText('Sign In');
  }

  async enterCredentials(email, password) {
    await this.typeInEditText(0, email);
    await this.typeInEditText(1, password);
  }

  async tapSignIn() {
    await this.tapText('Sign In');
  }

  async tapCreateAccount() {
    await this.tapText('Create Account');
  }

  async hasGoogleSignInButton() {
    return this.isTextDisplayed('Google', 5000);
  }
}

class MobileTabsPage extends BaseMobilePage {
  async openTab(tabLabel) {
    await this.tapText(tabLabel);
  }

  async runGapdhPresetAnalysis() {
    await this.openTab('Design');
    await this.tapText('GAPDH');
    await this.tapText('Run Analysis');
    return this.isTextDisplayed('Job created', 10000);
  }

  async openPrimersAndVerify() {
    await this.openTab('Primers');
    return this.isTextDisplayed('GC%', 5000);
  }

  async openRobustnessAndVerify() {
    await this.openTab('Robustness');
    return this.isTextDisplayed('Robustness', 5000);
  }

  async openMutationAndRun() {
    await this.openTab('Mutation');
    return this.isTextDisplayed('Mutation', 5000);
  }

  async openDimersAndVerify() {
    await this.openTab('Dimers');
    return this.isTextDisplayed('Dimer', 5000);
  }

  async openStructureAndVerify() {
    await this.openTab('2D Struct');
    return this.isTextDisplayed('Hairpin', 5000);
  }

  async openProfileAndSignOut() {
    await this.openTab('Profile');
    const visible = await this.isTextDisplayed('Backend Server Configuration', 5000);
    if (visible) {
      await this.tapText('Sign Out');
    }
    return visible;
  }
}

module.exports = { MobileAuthPage, MobileTabsPage };
