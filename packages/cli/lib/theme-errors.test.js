const { formatThemeNotFound } = require('./theme-errors');

// eslint-disable-next-line no-control-regex
const plain = (text) => text.replace(/\u001b\[[0-9;]*m/g, '');

describe('formatThemeNotFound', () => {
  it('names a short theme and the package to install', () => {
    const text = plain(formatThemeNotFound('jsonresume-theme-flat'));
    expect(text).toContain("Theme 'flat' not found.");
    expect(text).toContain('npm install jsonresume-theme-flat');
  });

  it('says a missing path is a folder, not a package', () => {
    const text = plain(formatThemeNotFound('./my-theme'));
    expect(text).toContain("No theme found at './my-theme'.");
    expect(text).not.toContain('npm install');
  });

  it('keeps a scoped package whole', () => {
    const text = plain(formatThemeNotFound('@acme/resume-theme'));
    expect(text).toContain("Theme '@acme/resume-theme' not found.");
    expect(text).toContain('npm install @acme/resume-theme');
  });
});
