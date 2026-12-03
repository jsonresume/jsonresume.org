#!/usr/bin/env node

import 'dotenv/config';

import init from './init';
import importResume from './import-resume';
import loadResumeOrReport from './load-resume';
import getSchema from './get-schema';
import validate from './validate';
import audit from './audit';

const pkg = require('../package.json');
const exportResume = require('./export-resume');
const serve = require('./serve');
const program = require('commander');
const chalk = require('chalk');
const path = require('path');
const { ThemeNotFoundError, formatThemeNotFound } = require('./theme-errors');
const { formatOkSummary } = require('./validate-errors');
const { discoverThemes, formatThemesList } = require('./list-themes');
const { longFlags } = require('./long-flags');

// Best-effort guess at the global `node_modules` root so `resume themes` also
// surfaces globally-installed themes (e.g. `npm install -g`). Derived from the
// node executable path; no network or extra dependency required.
const globalNodeModules = () => {
  try {
    // <prefix>/bin/node -> <prefix>/lib/node_modules (POSIX),
    // <prefix>/node.exe -> <prefix>/node_modules (Windows).
    const binDir = path.dirname(process.execPath);
    const candidates = [
      path.join(binDir, '..', 'lib', 'node_modules'),
      path.join(binDir, 'node_modules'),
    ];
    return candidates;
  } catch (err) {
    return [];
  }
};

const normalizeTheme = (value, defaultValue) => {
  const theme = value || defaultValue;
  // Paths and scoped packages (`@scope/name`) are used as-is; only bare short
  // names get the `jsonresume-theme-` prefix.
  if (theme[0] === '.' || theme[0] === '/' || theme[0] === '@') {
    return theme;
  }
  return theme.match('jsonresume-theme-.*')
    ? theme
    : `jsonresume-theme-${theme}`;
};

(async () => {
  program
    .name('resume')
    .usage('[command] [options]')
    .version(pkg.version)
    .option(
      '-F, --force',
      'Used by `publish` and `export` - bypasses schema testing.',
    )
    .option(
      '-t, --theme <theme name>',
      'Theme used by `export` and `serve` (browse themes at https://jsonresume.org/themes/), or a path starting with . (use . for current directory or ../some/other/dir)',
      normalizeTheme,
      // `even` ships with the CLI and renders sparse resumes; `elegant` (the
      // old default) throws when optional sections are missing.
      'jsonresume-theme-even',
    )
    .option('-f, --format <file type extension>', 'Used by `export`.')
    .option(
      '-r, --resume <resume filename>',
      "path to the resume in json format. Use '-' to read from stdin",
      'resume.json',
    )
    .option('-p, --port <port>', 'Used by `serve` (default: 4000)', 4000)
    .option(
      '-s, --silent',
      'Used by `serve` to tell it if open browser auto or not.',
      false,
    )
    .option(
      '-d, --dir <path>',
      'Used by `serve` to indicate a public directory path.',
      'public',
    )
    .option(
      '--schema <relativePath>',
      'Used by `validate` to validate against a custom schema.',
    );

  program
    .command('init')
    .description('Initialize a resume.json file')
    .action(async () => {
      await init({ resumePath: program.resume });
    });

  program
    .command('import <file>')
    .description(
      'Make resume.json from a PDF, Word .docx, LinkedIn export .zip or .txt (read by jsonresume.org; nothing is saved there)',
    )
    .option('-f, --force', 'Replace resume.json if it exists')
    .action(async (file, options) => {
      await importResume({
        file,
        resumePath: program.resume,
        force: Boolean(options.force),
      });
    });

  program
    .command('validate')
    .description("Validate your resume's schema")
    .action(async () => {
      const resume = await loadResumeOrReport(program.resume);
      if (resume === null) {
        return;
      }
      let schema;
      try {
        schema = await getSchema({ path: program.schema });
      } catch (e) {
        console.error(chalk.red('Could not load schema.'));
        console.error(e.message || String(e));
        process.exitCode = 1;
        return;
      }
      try {
        await validate({
          resume,
          schema,
        });
        console.log(chalk.green(formatOkSummary(resume, program.resume)));
      } catch (e) {
        console.error(chalk.red(e.message));
        process.exitCode = 1;
      }
    });

  program
    .command('export [fileName]')
    .description(
      'Export locally to .html, .pdf, .md (markdown) or .txt (text). Supply a --format <file format> flag and argument to specify export format. .md and .txt need no theme; pick a theme for .html/.pdf with --theme (https://jsonresume.org/themes/). For .pdf on Linux CI or in containers, set RESUME_PUPPETEER_NO_SANDBOX=1.',
    )
    .action(async (fileName) => {
      const resume = await loadResumeOrReport(program.resume);
      if (resume === null) {
        return;
      }
      exportResume(
        { ...program, resume, fileName },
        (err, fileName, format) => {
          if (err) {
            if (err instanceof ThemeNotFoundError) {
              console.error(formatThemeNotFound(err.theme));
            } else {
              console.error(err.message || err);
            }
            process.exitCode = 1;
            return;
          }
          console.log(
            chalk.green(
              '\nDone! Find your new',
              format,
              'resume at:\n',
              path.resolve(process.cwd(), fileName + format),
            ),
          );
        },
      );
    });

  program
    .command('themes')
    .description(
      'List JSON Resume themes installed in node_modules (the slug to pass to --theme). Browse the full gallery at https://jsonresume.org/themes/.',
    )
    .action(async () => {
      const themes = discoverThemes({
        cwd: process.cwd(),
        // plus the CLI's own install, where its bundled themes live
        extraNodeModules: [
          ...globalNodeModules(),
          path.join(__dirname, '..', 'node_modules'),
          path.join(__dirname, '..', '..'),
        ],
      });
      console.log(formatThemesList(themes));
    });

  program
    .command('audit [resumeFile]')
    .description(
      'Score your resume for ATS (Applicant Tracking System) friendliness: renders it with a theme to HTML, runs @jsonresume/ats-validator, and prints a score, per-check results and recommendations. Advisory only (always exits 0 on success). Pick a theme with --theme (default: even).',
    )
    .action(async (resumeFile) => {
      const resume = await loadResumeOrReport(resumeFile || program.resume);
      if (resume === null) {
        return;
      }
      await audit({ resume, themePath: program.theme });
    });

  program
    .command('serve')
    .description('Serve resume at http://localhost:4000/')
    .action(async () => {
      serve({
        ...program,
        resumeFilename: program.resume,
      });
    });

  await program.parseAsync(
    longFlags(
      process.argv,
      program.options.map((option) => option.long),
    ),
  );

  const validCommands = program.commands.map((cmd) => {
    return cmd._name;
  });

  // https://github.com/tj/commander.js/blob/master/CHANGELOG.md#testing-for-no-arguments
  if (program.rawArgs.length < 3) {
    console.log(chalk.cyan('resume-cli:'), 'https://jsonresume.org', '\n');
    program.help();
  } else if (validCommands.indexOf(process.argv[2]) === -1) {
    console.log(chalk.red('Invalid argument:'), process.argv[2]);
    console.log(chalk.cyan('resume-cli:'), 'https://jsonresume.org', '\n');
    program.help();
  }
})();
