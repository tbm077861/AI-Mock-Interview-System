import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { EXPERIMENTS_DIR, TESTSET_PATH, runPool, withRetry } from './thamso.mjs';

process.env.AI_PROVIDER = 'openai';
process.env.AI_MODEL = process.env.AI_MODEL || 'gpt-4o-mini';

const { generateNextQuestionRaw, activeModel } = await import('../src/ai/llmProvider.js');

const OUT_DIR = join(EXPERIMENTS_DIR, 'hoi-don');
const RESULT_PATH = join(OUT_DIR, 'ketqua_hoi_don.json');
const REPORT_PATH = join(OUT_DIR, 'KETQUA_HOI_DON.md');
const SO_MAU_MOI_NHOM = 9;

mkdirSync(OUT_DIR, { recursive: true });
const items = JSON.parse(readFileSync(TESTSET_PATH, 'utf8'));
const groups = [
  ['mo_ho', 'Câu trả lời mơ hồ (nhóm Kém)', items.filter((x) => x.quality === 'kem').slice(0, SO_MAU_MOI_NHOM)],
  ['day_du', 'Câu trả lời đầy đủ (nhóm Tốt)', items.filter((x) => x.quality === 'tot').filter((_, i) => i % 2 === 0).slice(0, SO_MAU_MOI_NHOM)],
];

const tasks = groups.flatMap(([nhom, , list]) => list.map((item) => ({ nhom, item })));
const results = [];
await runPool(tasks, async ({ nhom, item }) => {
  const session = { position: item.position, level: item.level, type: item.type };
  const history = [{ content: item.question, answer: item.answer }];
  const cauHoiTiep = await withRetry(() => generateNextQuestionRaw({ session, history }), { label: item.id });
  results.push({ nhom, itemId: item.id, cauHoi: item.question, cauTraLoi: item.answer, cauHoiTiep, laHoiDon: null });
}, 3);
results.sort((a, b) => (a.nhom + a.itemId).localeCompare(b.nhom + b.itemId));

const md = [];
md.push('# ĐÁNH GIÁ ĐỊNH TÍNH KHẢ NĂNG HỎI DỒN CỦA LLM');
md.push('');
md.push(`- Mô hình ${activeModel()}, temperature 0,7, mỗi mẫu là một lượt hỏi đáp rồi yêu cầu sinh câu hỏi tiếp theo.`);
md.push('- Cột "Là hỏi dồn" do người đánh giá điền: Có nếu câu hỏi tiếp theo đào sâu chính nội dung câu trả lời trước, Không nếu chuyển sang chủ đề khác.');
md.push('');
for (const [nhom, title] of groups) {
  md.push(`## ${title}`);
  md.push('');
  md.push('| Mẫu | Câu hỏi | Câu trả lời của ứng viên | Câu hỏi tiếp theo do LLM sinh | Là hỏi dồn |');
  md.push('|---|---|---|---|---|');
  for (const r of results.filter((x) => x.nhom === nhom)) {
    md.push(`| ${r.itemId} | ${r.cauHoi} | ${r.cauTraLoi.replace(/\|/g, '/')} | ${r.cauHoiTiep.replace(/\|/g, '/')} | |`);
  }
  md.push('');
}

writeFileSync(RESULT_PATH, JSON.stringify(results, null, 2), 'utf8');
writeFileSync(REPORT_PATH, md.join('\n'), 'utf8');
console.log(md.join('\n'));
console.log(`\nĐã ghi ${RESULT_PATH}\nĐã ghi ${REPORT_PATH}`);
process.exit(0);
