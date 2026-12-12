import fs from 'fs';
import os from 'os';
import path from 'path';
import util from 'util';
import renderHTML, {
  loadTheme,
  resolveThemePath,
  withStringLocations,
} from './render-html';
import { ThemeNotFoundError } from './theme-errors';

describe('renderHTML', () => {
  beforeAll(() => {
    const originalRequireResolve = require.resolve;
    const mockThemePath = 'mock/path/to/jsonresume-theme-even';
    require.resolve = (...args) => {
      if (args[0] === 'jsonresume-theme-even') {
        return mockThemePath;
      }
      return originalRequireResolve.apply(require, ...args);
    };
    require.cache[mockThemePath] = {
      render: () => 'here-is-your-mocked-theme',
    };
  });
  const resume = {
    basics: {
      name: 'test',
      label: 'Programmer',
      email: 'test4@test.com',
    },
  };

  it('should reject when theme is not available', async () => {
    await expect(
      renderHTML({ resume, themePath: 'unknown' }),
    ).rejects.toBeTruthy();
  });

  const location = { city: 'Bangkok', countryCode: 'TH' };
  it.each([
    [
      'a theme that opts in',
      'exports.supportsStructuredLocations = true;',
      location,
      location,
    ],
    ['a legacy theme with structured locations', '', location, 'Bangkok, TH'],
    ['a legacy theme with string locations', '', 'Portugal', 'Portugal'],
  ])(
    'renders locations with the expected warning behavior for %s',
    async (_theme, themeOptions, inputLocation, expectedLocation) => {
      const dir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'resume-cli-locations-'),
      );
      const themePath = path.join(dir, 'index.cjs');
      const resumeWithLocations = {
        basics: { location },
        work: [{ location: inputLocation }, { location: 'Remote' }],
        education: [{ location: inputLocation }],
        volunteer: [{ location: inputLocation }],
      };
      const deprecation = jest.spyOn(util, 'deprecate');

      try {
        fs.writeFileSync(
          themePath,
          `exports.render = JSON.stringify;\n${themeOptions}`,
        );
        const rendered = await renderHTML({
          resume: resumeWithLocations,
          themePath,
        });
        expect(JSON.parse(rendered)).toEqual({
          basics: { location },
          work: [{ location: expectedLocation }, { location: 'Remote' }],
          education: [{ location: expectedLocation }],
          volunteer: [{ location: expectedLocation }],
        });
        expect(
          deprecation.mock.calls.some(
            ([, , code]) => code === 'RESUME_CLI_LEGACY_LOCATIONS',
          ),
        ).toBe(inputLocation !== expectedLocation);
      } finally {
        deprecation.mockRestore();
        fs.rmSync(themePath, { force: true });
        fs.rmdirSync(dir);
      }
    },
  );

  describe('should render html when theme is available', () => {
    it('with long theme name', async () => {
      expect(
        await renderHTML({ resume, themePath: 'jsonresume-theme-even' }),
      ).toStartWith('<!doctype html>');
    });

    it('with short theme name', async () => {
      expect(await renderHTML({ resume, themePath: 'even' })).toStartWith(
        '<!doctype html>',
      );
    });

    it('should reject theme with invalid path', async () => {
      await expect(
        renderHTML({ resume, themePath: './unknown' }),
      ).rejects.toBeTruthy();
    });

    it('with local theme path', async () => {
      expect(
        await renderHTML({
          resume,
          themePath: './node_modules/jsonresume-theme-even',
        }),
      ).toStartWith('<!doctype html>');
    });
  });
});

describe('resolveThemePath', () => {
  // On-disk fixtures: a fake install root with a node_modules directory so we
  // can exercise real require.resolve behavior without touching the repo.
  let root;
  let cwdSpy;

  const makeTheme = (dirName, { main } = {}) => {
    const themeDir = path.join(root, 'node_modules', dirName);
    const entryFile = path.join(themeDir, main || 'index.js');
    fs.mkdirSync(path.dirname(entryFile), { recursive: true });
    const pkg = { name: dirName, version: '1.0.0' };
    if (main) {
      pkg.main = main;
    }
    fs.writeFileSync(path.join(themeDir, 'package.json'), JSON.stringify(pkg));
    fs.writeFileSync(
      entryFile,
      'module.exports = { render: () => "<!doctype html>" };',
    );
  };

  beforeAll(() => {
    root = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'resume-cli-themes-')),
    );
    makeTheme('jsonresume-theme-short');
    // A literal directory the (previously broken) prefix fallback would have
    // matched for the scoped-looking specifier "@scoped".
    makeTheme('jsonresume-theme-@scoped');
    makeTheme('jsonresume-theme-nested', { main: 'lib/entry.js' });
    fs.mkdirSync(path.join(root, 'sub'), { recursive: true });
  });

  afterAll(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  afterEach(() => {
    if (cwdSpy) {
      cwdSpy.mockRestore();
      cwdSpy = undefined;
    }
  });

  const mockCwd = (dir) => {
    cwdSpy = jest.spyOn(process, 'cwd').mockReturnValue(dir);
  };

  it('adds the jsonresume-theme- prefix for bare short names', () => {
    mockCwd(root);
    expect(resolveThemePath('short')).toBe(
      path.join(root, 'node_modules', 'jsonresume-theme-short', 'index.js'),
    );
  });

  it('does not apply the prefix fallback to scoped specifiers', () => {
    mockCwd(root);
    // The old guard tested the wrong variable (`path`, always false here) and
    // coerced it to the string "false", so the fallback ran unconditionally
    // and "@scoped" would have resolved to jsonresume-theme-@scoped.
    expect(() => resolveThemePath('@scoped')).toThrow(ThemeNotFoundError);
  });

  it('resolves themes hoisted to a parent node_modules', () => {
    mockCwd(path.join(root, 'sub'));
    expect(resolveThemePath('jsonresume-theme-short')).toBe(
      path.join(root, 'node_modules', 'jsonresume-theme-short', 'index.js'),
    );
  });

  it('resolves package.json main entries that are not index.js', () => {
    mockCwd(root);
    expect(resolveThemePath('jsonresume-theme-nested')).toBe(
      path.join(
        root,
        'node_modules',
        'jsonresume-theme-nested',
        'lib',
        'entry.js',
      ),
    );
  });

  it('throws ThemeNotFoundError for unknown themes', () => {
    mockCwd(root);
    expect(() => resolveThemePath('definitely-not-installed')).toThrow(
      ThemeNotFoundError,
    );
  });

  it('throws ThemeNotFoundError for unresolvable relative paths', () => {
    mockCwd(root);
    expect(() => resolveThemePath('./missing-local-theme')).toThrow(
      ThemeNotFoundError,
    );
  });
});

describe('loadTheme', () => {
  it('uses the default export when the module does not export render itself', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'resume-cli-default-'));
    fs.writeFileSync(
      path.join(dir, 'index.js'),
      "module.exports = { default: { render: () => 'from-default' } };",
    );
    const cwd = process.cwd();
    process.chdir(path.dirname(dir));
    try {
      const theme = await loadTheme(`./${path.basename(dir)}`);
      expect(theme.render()).toBe('from-default');
    } finally {
      process.chdir(cwd);
    }
  });

  it("falls back to the CLI's own install for themes the project doesn't have", () => {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'resume-cli-empty-'));
    const cwd = process.cwd();
    process.chdir(empty);
    try {
      // jsonresume-theme-even is a CLI dependency, not installed in `empty`
      expect(resolveThemePath('jsonresume-theme-even')).toContain(
        'jsonresume-theme-even',
      );
    } finally {
      process.chdir(cwd);
    }
  });
});

describe('withStringLocations', () => {
  it('formats structured entry locations for themes and leaves strings', () => {
    const out = withStringLocations({
      work: [
        { location: { city: 'Oslo', countryCode: 'NO' } },
        { location: 'Remote' },
      ],
      education: [
        { location: { city: 'Lagos', region: 'LA', countryCode: 'NG' } },
      ],
    });
    expect(out.work.map((w) => w.location)).toEqual(['Oslo, NO', 'Remote']);
    expect(out.education[0].location).toBe('Lagos, LA, NG');
  });
});
