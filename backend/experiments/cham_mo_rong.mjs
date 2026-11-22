import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { readArgs, EXPERIMENTS_DIR, BIEN_THE, MO_HINH_CHINH, runPool, withRetry } from './thamso.mjs';

const args = readArgs();
process.env.AI_PROVIDER = 'openai';
process.env.AI_MODEL = args.model || MO_HINH_CHINH;

const { evaluateAnswerDetailed, activeModel } = await import('../src/ai/llmProvider.js');
const { CRITERIA } = await import('../src/ai/constants.js');

const OUT_DIR = join(EXPERIMENTS_DIR, 'mo-rong');
const TESTSET_PATH = join(OUT_DIR, 'testset_mo_rong.json');
const CONFIGS = (args['cau-hinh'] || 'A').split(',');
const CONCURRENCY = Number(args['song-song']) || 5;

const items = JSON.parse(readFileSync(TESTSET_PATH, 'utf8'));

for (const cauHinh of CONFIGS) {
  if (!BIEN_THE[cauHinh]) throw new Error(`Cấu hình không tồn tại: ${cauHinh}`);
  const resultPath = join(OUT_DIR, `ketqua_${activeModel()}_${cauHinh}.json`);
  const results = existsSync(resultPath) ? JSON.parse(readFileSync(resultPath, 'utf8')) : [];
  const done = new Set(results.map((r) => r.itemId));
  const tasks = items.filter((item) => !done.has(item.id));
  console.log(`${activeModel()} cấu hình ${cauHinh}: ${tasks.length} mẫu cần chấm (${results.length} đã có).`);

  let finished = 0;
  await runPool(tasks, async (item) => {
    const payload = { question: item.question, answer: item.answer, session: { position: item.position, level: item.level, type: item.type } };
    const startedAt = Date.now();
    const { evaluation, usage } = await withRetry(() => evaluateAnswerDetailed(payload, BIEN_THE[cauHinh].options), { label: item.id });
    const scores = {};
    for (const c of CRITERIA) scores[c.key] = evaluation[c.key];
    results.push({
      itemId: item.id,
      position: item.position,
      level: item.level,
      type: item.type,
      quality: item.quality,
      ...scores,
      total: evaluation.total,
      latencyMs: Date.now() - startedAt,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
    });
    finished++;
    if (finished % 30 === 0 || finished === tasks.length) {
      writeFileSync(resultPath, JSON.stringify(results, null, 2), 'utf8');
      console.log(`  ${finished}/${tasks.length}`);
    }
  }, CONCURRENCY);

  results.sort((a, b) => a.itemId.localeCompare(b.itemId));
  writeFileSync(resultPath, JSON.stringify(results, null, 2), 'utf8');
  console.log(`Đã ghi ${resultPath}`);
}
process.exit(0);
