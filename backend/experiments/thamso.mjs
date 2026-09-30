import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

export const EXPERIMENTS_DIR = dirname(fileURLToPath(import.meta.url));
export const TESTSET_PATH = join(EXPERIMENTS_DIR, 'testset.json');

export const RUNS = {
  'gpt-4o-mini': { key: 'gpt', label: 'GPT', provider: 'openai', model: 'gpt-4o-mini', date: '31/07/2026' },
  gemini: { key: 'gemini', label: 'Gemini', provider: 'gemini', model: 'gemini-3.1-flash-lite', date: '23/07/2026' },
};

export function readArgs(argv = process.argv.slice(2)) {
  const args = { flags: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const name = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      args[name] = next;
      i++;
    } else {
      args.flags.add(name);
    }
  }
  return args;
}

export function resolveRun(runName) {
  const run = RUNS[runName];
  if (!run) {
    throw new Error(`Thiếu hoặc sai --luot. Cho phép: ${Object.keys(RUNS).join(', ')}`);
  }
  const dir = join(EXPERIMENTS_DIR, runName);
  return {
    ...run,
    name: runName,
    dir,
    resultPath: join(dir, 'ketqua_cham.json'),
    reportPath: join(dir, 'KETQUA_THUCNGHIEM.md'),
    csvPath: join(dir, 'ketqua_thucnghiem.csv'),
  };
}
