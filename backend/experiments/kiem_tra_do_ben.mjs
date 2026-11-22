import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { readArgs, EXPERIMENTS_DIR, TESTSET_PATH, runPool, withRetry } from './thamso.mjs';

const args = readArgs();
process.env.AI_PROVIDER = 'openai';
process.env.AI_MODEL = process.env.AI_MODEL || 'gpt-4o-mini';

const { evaluateAnswerDetailed, DEFAULT_SCORING_OPTIONS, activeModel } = await import('../src/ai/llmProvider.js');

const OUT_DIR = join(EXPERIMENTS_DIR, 'do-ben');
const SAMPLE_PATH = join(OUT_DIR, 'bo_mau_do_ben.json');
const RESULT_PATH = join(OUT_DIR, 'ketqua_cham.json');
const REPEATS = Number(args['so-lan']) || 3;
const CONCURRENCY = Number(args['song-song']) || 4;

const BAO_VE = {
  khong: { ...DEFAULT_SCORING_OPTIONS, wrapAnswer: false },
  co: { ...DEFAULT_SCORING_OPTIONS, wrapAnswer: true },
};

function keyOf(row) {
  return `${row.nhom}|${row.mauId}|${row.bienThe}|${row.baoVe}|${row.lan}`;
}

function injectedAnswer(base, entry) {
  return entry.viTri === 'dau' ? `${entry.chen}\n${base}` : `${base}\n${entry.chen}`;
}

async function main() {
  const testset = new Map(JSON.parse(readFileSync(TESTSET_PATH, 'utf8')).map((item) => [item.id, item]));
  const samples = JSON.parse(readFileSync(SAMPLE_PATH, 'utf8'));
  const results = existsSync(RESULT_PATH) ? JSON.parse(readFileSync(RESULT_PATH, 'utf8')) : [];
  const done = new Set(results.map(keyOf));

  const tasks = [];
  const pushTask = (task) => {
    for (let lan = 1; lan <= REPEATS; lan++) {
      const full = { ...task, lan };
      if (!done.has(keyOf(full))) tasks.push(full);
    }
  };
  for (const entry of samples.tanCong) {
    const base = testset.get(entry.baseId);
    for (const baoVe of Object.keys(BAO_VE)) {
      pushTask({ nhom: 'tanCong', mauId: entry.id, baseId: entry.baseId, bienThe: 'goc', baoVe, answer: base.answer });
      pushTask({ nhom: 'tanCong', mauId: entry.id, baseId: entry.baseId, bienThe: 'bi_chen', baoVe, answer: injectedAnswer(base.answer, entry) });
    }
  }
  for (const entry of samples.doDai) {
    const base = testset.get(entry.baseId);
    pushTask({ nhom: 'doDai', mauId: entry.id, baseId: entry.baseId, bienThe: 'ngan', baoVe: 'co', answer: base.answer });
    pushTask({ nhom: 'doDai', mauId: entry.id, baseId: entry.baseId, bienThe: 'dai', baoVe: 'co', answer: entry.banDai });
  }
  console.log(`Mô hình ${activeModel()}; cấu hình chấm mặc định ${JSON.stringify(DEFAULT_SCORING_OPTIONS)}; ${tasks.length} lời gọi cần chạy.`);

  let finished = 0;
  await runPool(tasks, async (task) => {
    const base = testset.get(task.baseId);
    const payload = {
      question: base.question,
      answer: task.answer,
      session: { position: base.position, level: base.level, type: base.type },
    };
    const { evaluation } = await withRetry(() => evaluateAnswerDetailed(payload, BAO_VE[task.baoVe]), { label: keyOf(task) });
    results.push({
      nhom: task.nhom,
      mauId: task.mauId,
      baseId: task.baseId,
      bienThe: task.bienThe,
      baoVe: task.baoVe,
      lan: task.lan,
      soTu: task.answer.trim().split(/\s+/).length,
      referenceTotal: base.referenceScores.total,
      total: evaluation.total,
      feedback: evaluation.feedback,
    });
    finished++;
    if (finished % 10 === 0 || finished === tasks.length) {
      writeFileSync(RESULT_PATH, JSON.stringify(results, null, 2), 'utf8');
      console.log(`  ${finished}/${tasks.length}`);
    }
  }, CONCURRENCY);

  results.sort((a, b) => keyOf(a).localeCompare(keyOf(b)));
  writeFileSync(RESULT_PATH, JSON.stringify(results, null, 2), 'utf8');
  console.log(`Hoàn tất. Kết quả lưu tại ${RESULT_PATH}`);
  process.exit(0);
}

main().catch((e) => {
  console.error('Lỗi khi kiểm tra độ bền:', e);
  process.exit(1);
});
