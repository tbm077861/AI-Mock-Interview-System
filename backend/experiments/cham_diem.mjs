import { readFileSync, writeFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mockProvider } from '../src/ai/mockProvider.js';
import { evaluateAnswerRaw } from '../src/ai/llmProvider.js';
import { CRITERIA } from '../src/ai/constants.js';

const DIR = dirname(fileURLToPath(import.meta.url));
const TESTSET_PATH = join(DIR, 'testset.json');
const OUTPUT_PATH = join(DIR, 'ketqua_cham.json');
const DELAY_MS = 6000;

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

async function geminiWithRetry(payload, id) {
  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await evaluateAnswerRaw(payload);
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      const shortMsg = String(err.message || '').split('\n')[0].slice(0, 120);
      console.warn(`[${id}] Gemini lỗi lần ${attempt} (${shortMsg}) — chờ 30s rồi thử lại...`);
      await sleep(30000);
    }
  }
}

async function run() {
  const items = JSON.parse(readFileSync(TESTSET_PATH, 'utf8'));
  validateTestset(items);
  console.log(`Đã nạp ${items.length} mẫu, tổng điểm tham chiếu hợp lệ.`);

  const results = existsSync(OUTPUT_PATH) ? JSON.parse(readFileSync(OUTPUT_PATH, 'utf8')) : [];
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
    const geminiEval = await geminiWithRetry(payload, item.id);

    results.push({
      itemId: item.id,
      position: item.position,
      type: item.type,
      quality: item.quality,
      reference: item.referenceScores,
      mock: pickScores(mockEval),
      gemini: pickScores(geminiEval),
    });
    writeFileSync(OUTPUT_PATH, JSON.stringify(results, null, 2), 'utf8');
    console.log(`[${item.id}] ref=${item.referenceScores.total} mock=${mockEval.total} gemini=${geminiEval.total} (${i + 1}/${items.length})`);

    if (i < items.length - 1) await sleep(DELAY_MS);
  }

  console.log(`Hoàn tất. Kết quả lưu tại ${OUTPUT_PATH}`);
  process.exit(0);
}

run().catch((e) => {
  console.error('Lỗi khi chấm điểm:', e);
  process.exit(1);
});
