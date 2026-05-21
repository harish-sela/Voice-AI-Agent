const { mkdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = resolve(__dirname, '..');
const tempRoot = join(repoRoot, 'ai-services', '.pytest-runs');
const basetemp = join(tempRoot, `run-${Date.now()}`);

mkdirSync(basetemp, { recursive: true });

const result = spawnSync(
  process.platform === 'win32' ? 'python' : 'python3',
  [
    '-m',
    'pytest',
    'ai-services',
    `--basetemp=${basetemp}`,
    '-p',
    'no:cacheprovider',
  ],
  {
    cwd: repoRoot,
    env: {
      ...process.env,
      TEMP: basetemp,
      TMP: basetemp,
      TMPDIR: basetemp,
    },
    stdio: 'inherit',
  },
);

process.exit(result.status ?? 1);
