/**
 * Reads `-theme .` as `--theme .`. With one dash, commander takes `-theme`
 * as `-t heme`, and the export failed with "Theme 'heme' not found"
 * (resume-cli#784, reported twice). Only exact long option names are
 * rewritten, and nothing after `--`.
 */
const longFlags = (argv, longs) => {
  const known = new Set(longs);
  const end = argv.indexOf('--');
  return argv.map((arg, i) => {
    if (i < 2 || (end !== -1 && i > end)) return arg;
    const match = /^-([a-z][a-z-]+)(=.*)?$/.exec(arg);
    return match && known.has(`--${match[1]}`) ? `-${arg}` : arg;
  });
};

module.exports = { longFlags };
