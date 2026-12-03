import { promisify } from 'util';
import fs from 'fs';
import chalk from 'chalk';
import yesno from 'yesno';
import { set } from 'object-path-immutable';
import exists from 'file-exists';
import readCB from 'read';

const writeFile = promisify(fs.writeFile);
const read = promisify(readCB);
const resume = require('@jsonresume/schema/sample.resume.json');

export default async ({ resumePath, interactive = process.stdin.isTTY }) => {
  if (await exists(resumePath)) {
    console.log(
      chalk.yellow('There is already a resume.json file in this directory.'),
    );
    if (!interactive) {
      // Can't ask, so never overwrite silently.
      console.error(
        `Not overwriting ${resumePath}: stdin is not interactive. Delete it or run \`resume init\` in a terminal.`,
      );
      process.exitCode = 1;
      return;
    }
    if (!(await yesno({ question: 'Do you want to override?' }))) {
      return;
    }
  }
  if (!interactive) {
    // No TTY (CI, piped stdin): write the sample as if every prompt was left
    // blank rather than exiting without a word.
    console.log('stdin is not interactive; skipping the name/email prompts.');
    await writeFile(
      resumePath,
      JSON.stringify(personalize({ name: '', email: '' }), undefined, 2),
    );
    printNextSteps(resumePath);
    return;
  }
  console.log(`This utility will generate a file at ${resumePath}.`);
  console.log(
    'Fill out your name and email to get started, or leave the fields blank.',
  );
  console.log('All fields are optional.\n');
  console.log('Press ^C at any time to quit.');

  const name = await read({
    prompt: 'name: ',
  });
  const email = await read({
    prompt: 'email: ',
  });

  await writeFile(
    resumePath,
    JSON.stringify(personalize({ name, email }), undefined, 2),
  );
  printNextSteps(resumePath);
};

// A field left blank keeps the sample's value: an empty email fails the
// schema's email format, so `resume init` then `resume validate` failed.
function personalize(fields) {
  return Object.entries(fields).reduce(
    (acc, [key, value]) =>
      value && value.trim() ? set(acc, `basics.${key}`, value.trim()) : acc,
    resume,
  );
}

function printNextSteps(resumePath) {
  console.log(`Your resume has been created at ${resumePath}`);
  console.log('');
  console.log(
    'To generate a formatted .html .md .txt or .pdf resume from your resume',
  );
  console.log(
    'type: `resume export [someFileName]` including file extension eg: `resume export myresume.html`',
  );
  console.log(
    '\nYou can optionally specify an available theme for html and pdf resumes using the --theme flag.',
  );
  console.log('Example: `resume export myresume.pdf --theme even`');
  console.log('Or simply type: `resume export` and follow the prompts.');
  console.log('');
}
