import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { readArgs, resolveRun, TESTSET_PATH } from './thamso.mjs';

const args = readArgs();
const run = resolveRun(args.luot);
const onlyMock = args.flags.has('chi-mock');

if (!onlyMock) {
  process.env.AI_PROVIDER = run.provider;
  process.env.AI_MODEL = process.env.AI_MODEL || run.model;
}

const { mockProvider } = await import('../src/ai/mockProvider.js');
const { evaluateAnswerRaw } = await import('../src/ai/llmProvider.js');
const { CRITERIA } = await import('../src/ai/constants.js');

const DELAY_MS = 2000;
const RETRY_DELAY_MS = 10000;
const MAX_ATTEMPTS = 5;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pickScores(evaluation) {
  const out = {};
  for (const c of CRITERIA) out[c.key] = evaluation[c.key];
  out.total = evaluation.total;
  return out;
}

function validateTestset(items) {
  for (const item of items) {
    const ref = item.referenceScores;
    const sum = Math.round(CRITERIA.reduce((s, c) => s + ref[c.key], 0) * 10) / 10;
    if (sum !== ref.total) {
      throw new Error(`Tổng điểm tham chiếu sai ở ${item.id}: ${sum} != ${ref.total}`);
    }
  }
}

async function llmWithRetry(payload, id) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const startedAt = Date.now();
    try {
      const evaluation = await evaluateAnswerRaw(payload);
      return { evaluation, latencyMs: Date.now() - startedAt };
    } catch (err) {
      if (attempt === MAX_ATTEMPTS) throw err;
      const shortMsg = String(err.message || '').split('\n')[0].slice(0, 120);
      console.warn(`[${id}] ${run.label} lỗi lần ${attempt} (${shortMsg}), chờ ${RETRY_DELAY_MS / 1000}s rồi thử lại...`);
      await sleep(RETRY_DELAY_MS);
    }
  }
}

async function rescoreMockOnly(items) {
  if (!existsSync(run.resultPath)) throw new Error(`Chưa có ${run.resultPath} để chấm lại phần mock.`);
  const results = JSON.parse(readFileSync(run.resultPath, 'utf8'));
  const byId = new Map(items.map((item) => [item.id, item]));
  let changed = 0;
  for (const row of results) {
    const item = byId.get(row.itemId);
    const session = { position: item.position, level: item.level, type: item.type };
    const mockEval = await mockProvider.evaluateAnswer({ question: item.question, answer: item.answer, session });
    const next = pickScores(mockEval);
    if (next.total !== row.mock.total) changed++;
    row.mock = next;
  }
  writeFileSync(run.resultPath, JSON.stringify(results, null, 2), 'utf8');
  console.log(`Đã chấm lại mock cho ${results.length} mẫu (${changed} mẫu đổi tổng điểm). Điểm ${run.label} và tham chiếu giữ nguyên.`);
}

async function scoreWithLlm(items) {
  mkdirSync(run.dir, { recursive: true });
  const results = existsSync(run.resultPath) ? JSON.parse(readFileSync(run.resultPath, 'utf8')) : [];
  const doneIds = new Set(results.map((r) => r.itemId));

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (doneIds.has(item.id)) {
      console.log(`[${item.id}] đã chấm trước đó, bỏ qua.`);
      continue;
    }
    const session = { position: item.position, level: item.level, type: item.type };
    const payload = { question: item.question, answer: item.answer, session };

    const mockEval = await mockProvider.evaluateAnswer(payload);
    const { evaluation, latencyMs } = await llmWithRetry(payload, item.id);

    results.push({
      itemId: item.id,
      position: item.position,
      type: item.type,
      quality: item.quality,
      reference: item.referenceScores,
      mock: pickScores(mockEval),
      [run.key]: pickScores(evaluation),
      latencyMs,
    });
    writeFileSync(run.resultPath, JSON.stringify(results, null, 2), 'utf8');
    console.log(`[${item.id}] ref=${item.referenceScores.total} mock=${mockEval.total} ${run.key}=${evaluation.total} ${latencyMs}ms (${i + 1}/${items.length})`);

    if (i < items.length - 1) await sleep(DELAY_MS);
  }
  console.log(`Hoàn tất. Kết quả lưu tại ${run.resultPath}`);
}

async function main() {
  const items = JSON.parse(readFileSync(TESTSET_PATH, 'utf8'));
  validateTestset(items);
  console.log(`Đã nạp ${items.length} mẫu, tổng điểm tham chiếu hợp lệ. Lượt chạy: ${run.name}.`);
  if (onlyMock) await rescoreMockOnly(items);
  else await scoreWithLlm(items);
  process.exit(0);
}

main().catch((e) => {
  console.error('Lỗi khi chấm điểm:', e);
  process.exit(1);
});
