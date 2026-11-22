import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname, resolve } from 'path';
import { readArgs, EXPERIMENTS_DIR, TESTSET_PATH, BIEN_THE, SO_LAN_LAP, MO_HINH_CHINH, tepKetQuaBienThe, tenTep, runPool, withRetry } from './thamso.mjs';

const args = readArgs();
process.env.AI_PROVIDER = 'openai';
process.env.AI_MODEL = args.model || MO_HINH_CHINH;
// --base-url: máy chủ tương thích OpenAI chạy trên máy, ví dụ Ollama (http://localhost:11434/v1).
if (args['base-url']) process.env.AI_BASE_URL = args['base-url'];
// --timeout-ms: thời gian chờ mỗi lời gọi (mặc định 25000), tăng lên khi mô hình chạy trên máy chậm.
if (args['timeout-ms']) process.env.AI_TIMEOUT_MS = args['timeout-ms'];

const { evaluateAnswerDetailed, activeModel } = await import('../src/ai/llmProvider.js');
const { CRITERIA } = await import('../src/ai/constants.js');

// --testset: chấm một tập khác bộ 45 mẫu (ví dụ câu trả lời thật). Kết quả ghi cạnh tệp đó,
// không trộn vào tệp kết quả của bộ 45 mẫu.
const TESTSET = args.testset ? resolve(args.testset) : TESTSET_PATH;
const OUT_DIR = args.testset ? dirname(TESTSET) : join(EXPERIMENTS_DIR, 'bien-the-prompt');
const RESULT_PATH = args.testset
  ? join(OUT_DIR, `ketqua_cham_${tenTep(process.env.AI_MODEL)}.json`)
  : join(OUT_DIR, tepKetQuaBienThe(process.env.AI_MODEL));
const CONCURRENCY = Number(args['song-song']) || 4;
// --gioi-han N: chỉ chấm N mẫu đầu, dùng để chạy thử.
const GIOI_HAN = Number(args['gioi-han']) || 0;

function loadResults() {
  return existsSync(RESULT_PATH) ? JSON.parse(readFileSync(RESULT_PATH, 'utf8')) : [];
}

function keyOf(row) {
  return `${row.cauHinh}|${row.lan}|${row.itemId}`;
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const allItems = JSON.parse(readFileSync(TESTSET, 'utf8'));
  const items = GIOI_HAN > 0 ? allItems.slice(0, GIOI_HAN) : allItems;
  const selected = args['cau-hinh'] ? args['cau-hinh'].split(',') : Object.keys(BIEN_THE);
  const results = loadResults();
  const done = new Set(results.map(keyOf));

  const tasks = [];
  for (const cauHinh of selected) {
    if (!BIEN_THE[cauHinh]) throw new Error(`Cấu hình không tồn tại: ${cauHinh}`);
    for (let lan = 1; lan <= SO_LAN_LAP; lan++) {
      for (const item of items) {
        const task = { cauHinh, lan, itemId: item.id, item };
        if (!done.has(keyOf(task))) tasks.push(task);
      }
    }
  }
  console.log(`Mô hình ${activeModel()}; ${tasks.length} lời gọi cần chạy (${results.length} đã có), ${CONCURRENCY} luồng song song.`);
  console.log(`Kết quả ghi vào ${RESULT_PATH}`);

  let finished = 0;
  await runPool(tasks, async (task) => {
    const { item } = task;
    const payload = {
      question: item.question,
      answer: item.answer,
      session: { position: item.position, level: item.level, type: item.type },
    };
    const startedAt = Date.now();
    const { evaluation, usage } = await withRetry(
      () => evaluateAnswerDetailed(payload, BIEN_THE[task.cauHinh].options),
      { label: `${task.cauHinh}-${task.lan}-${item.id}` },
    );
    const latencyMs = Date.now() - startedAt;
    const scores = {};
    for (const c of CRITERIA) scores[c.key] = evaluation[c.key];
    results.push({
      cauHinh: task.cauHinh,
      lan: task.lan,
      itemId: item.id,
      quality: item.quality ?? null,
      referenceTotal: item.referenceScores?.total ?? null,
      ...scores,
      total: evaluation.total,
      latencyMs,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      responseModel: usage.model ?? null,
      thoiDiem: new Date(startedAt).toISOString(),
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
  console.error('Lỗi khi chạy thử nghiệm biến thể prompt:', e);
  process.exit(1);
});
