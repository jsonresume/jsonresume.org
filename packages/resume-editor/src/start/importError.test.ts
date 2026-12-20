import { describe, expect, it } from 'vitest';
import { failed } from './importError';

describe('import errors', () => {
  it('says what still works when the model cannot read a file', () => {
    const file = failed('ImportFailed', 'file');
    expect(file).toContain('photos or scanned PDFs');
    expect(file).toContain('Word .docx');
    expect(file).toContain('pasted text');
  });

  it('asks for a name, email or jobs when pasted text has none', () => {
    expect(failed('ImportFailed', 'text')).toContain(
      'name, an email or your jobs'
    );
  });

  it('keeps the specific messages', () => {
    expect(failed('ImportTooLarge')).toContain('5 MB');
    expect(failed('NothingToImport', 'file')).toContain('scanned PDF');
  });
});
