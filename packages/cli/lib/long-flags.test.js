const { longFlags } = require('./long-flags');

const longs = ['--theme', '--format', '--resume', '--force', '--help'];
const node = ['node', 'resume'];

describe('longFlags', () => {
  it('reads a long option written with one dash', () => {
    expect(
      longFlags([...node, 'export', 'out.html', '-theme', '.'], longs),
    ).toEqual([...node, 'export', 'out.html', '--theme', '.']);
    expect(longFlags([...node, 'export', '-format=pdf'], longs)).toEqual([
      ...node,
      'export',
      '--format=pdf',
    ]);
  });

  it('leaves short flags, unknown words, values and anything after -- alone', () => {
    const argv = [
      ...node,
      'export',
      '-t',
      'even',
      '-F',
      '-colour',
      '--',
      '-theme',
    ];
    expect(longFlags(argv, longs)).toEqual(argv);
    expect(longFlags([...node, 'export', '--theme', '.'], longs)).toEqual([
      ...node,
      'export',
      '--theme',
      '.',
    ]);
  });
});
