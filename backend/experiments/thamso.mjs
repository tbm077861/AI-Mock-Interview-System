import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

export const EXPERIMENTS_DIR = dirname(fileURLToPath(import.meta.url));
export const TESTSET_PATH = join(EXPERIMENTS_DIR, 'testset.json');

export const RUNS = {
  'gpt-4o-mini': { key: 'gpt', label: 'GPT', provider: 'openai', model: 'gpt-4o-mini', date: '31/07/2026' },
  gemini: { key: 'gemini', label: 'Gemini', provider: 'gemini', model: 'gemini-3.1-flash-lite', date: '23/07/2026' },
};

export const BIEN_THE = {
  A: { label: 'A. Gốc, temperature 0,7', options: { temperature: 0.7, fewShot: false, reasoning: false, wrapAnswer: false } },
  B: { label: 'B. Temperature 0', options: { temperature: 0, fewShot: false, reasoning: false, wrapAnswer: false } },
  C: { label: 'C. B + 3 ví dụ neo điểm', options: { temperature: 0, fewShot: true, reasoning: false, wrapAnswer: false } },
  D: { label: 'D. C + phân tích từng tiêu chí', options: { temperature: 0, fewShot: true, reasoning: true, wrapAnswer: false } },
  // E trùng DEFAULT_SCORING_OPTIONS trong llmProvider.js: cấu hình hệ thống đang dùng khi chấm thật.
  E: { label: 'E. D + bọc thẻ answer (mặc định)', options: { temperature: 0, fewShot: true, reasoning: true, wrapAnswer: true } },
};
export const SO_LAN_LAP = 3;
export const MO_HINH_CHINH = 'gpt-4o-mini';
export const GIA_USD_MOI_TRIEU_TOKEN = {
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-6.1-sol': { input: 2, output: 10 },
  'gpt-6-astra': { input: 10, output: 50 },
};

// Tên mô hình như "qwen2.5:7b" có ký tự không đặt được trong tên tệp trên Windows.
export function tenTep(name) {
  return String(name).replace(/[:/\\]/g, '-');
}

export function tepKetQuaBienThe(model) {
  return model === MO_HINH_CHINH ? 'ketqua_cham.json' : `ketqua_cham_${tenTep(model)}.json`;
}

export async function runPool(tasks, worker, concurrency = 4) {
  let next = 0;
  async function loop() {
    while (next < tasks.length) {
      const index = next++;
      await worker(tasks[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, loop));
}

export async function withRetry(fn, { attempts = 5, delayMs = 8000, label = '' } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === attempts) throw err;
      const shortMsg = String(err.message || '').split('\n')[0].slice(0, 120);
      console.warn(`[${label}] lỗi lần ${attempt} (${shortMsg}), thử lại sau ${delayMs / 1000}s...`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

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
