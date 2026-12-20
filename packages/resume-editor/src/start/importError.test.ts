import { describe, expect, it } from 'vitest';
import { failed } from './importError';

describe('import errors', () => {
  it('says what may still work when the model cannot read a file', () => {
    const file = failed('ImportFailed', 'file');
    expect(file).toContain('Photos and scanned PDFs');
    expect(file).toContain('Pasting the text may work');
    expect(file).toContain('LinkedIn export');
  });

  it('says what the basic reader needs when pasted text gives nothing', () => {
    expect(failed('ImportFailed', 'text')).toContain(
      'a name, an email, a job or a school'
    );
    expect(failed('NothingToImport', 'text')).toContain('Paste the whole');
  });

  it('gives a plain try-again for the network or a server fault', () => {
    expect(failed('default', 'text')).toContain('Try again');
    expect(failed(undefined)).not.toContain('scanned');
  });

  it('keeps the specific messages', () => {
    expect(failed('ImportTooLarge')).toContain('5 MB');
    expect(failed('NothingToImport', 'file')).toContain('scanned PDF');
  });
});
