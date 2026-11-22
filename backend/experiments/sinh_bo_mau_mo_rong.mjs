import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { readArgs, EXPERIMENTS_DIR, runPool, withRetry } from './thamso.mjs';

const args = readArgs();
const { env } = await import('../src/config/env.js');
const { POSITIONS, LEVELS, TYPES } = await import('../src/ai/constants.js');
const { SCORING_RUBRIC } = await import('../src/ai/llmProvider.js');

const MODEL = args.model || 'gpt-5.6-luna';
const OUT_DIR = join(EXPERIMENTS_DIR, 'mo-rong');
const OUT_PATH = join(OUT_DIR, 'testset_mo_rong.json');
const TIERS = ['tot', 'tot', 'trung_binh', 'trung_binh', 'kem'];
const POSITION_CODES = { Backend: 'BE', Frontend: 'FE', 'Data Analyst': 'DA', Tester: 'QA', Fullstack: 'FS', Mobile: 'MB' };
const TYPE_CODES = { HR: 'HR', Technical: 'TECH', Behavioral: 'BEH', English: 'ENG' };
const LEVEL_CODES = { Fresher: 'FR', Junior: 'JR', Senior: 'SR' };

const SYSTEM = 'Bạn là chuyên gia tuyển dụng ngành Công nghệ thông tin tại Việt Nam, đang soạn dữ liệu để kiểm thử một bộ chấm điểm phỏng vấn. ' +
  'Bạn viết câu hỏi phỏng vấn và câu trả lời mô phỏng của ứng viên ở các mức chất lượng được chỉ định, đúng với rubric sau.\n\n' +
  SCORING_RUBRIC +
  '\n\nChỉ trả về JSON hợp lệ dạng {"items":[{"question":"string","answer":"string","quality":"tot|trung_binh|kem"}]}.';

function buildUserPrompt(position, level, type) {
  const english = type === 'English';
  return `Vị trí: ${position}. Cấp độ: ${level}. Hình thức phỏng vấn: ${type}.\n` +
    'Hãy viết đúng 5 mục, mỗi mục một câu hỏi KHÁC NHAU phù hợp với vị trí, cấp độ và hình thức trên, kèm một câu trả lời của ứng viên theo thứ tự chất lượng: ' +
    'mục 1 và 2 mức tot, mục 3 và 4 mức trung_binh, mục 5 mức kem.\n' +
    '- tot: đúng trọng tâm, có chiều sâu, lập luận theo trình tự, có ví dụ dự án cụ thể với kết quả đo được, giọng chắc chắn; 100 đến 150 từ.\n' +
    '- trung_binh: đúng ý chính nhưng chung chung, thiếu chiều sâu, ví dụ mơ hồ hoặc không có kết quả; mục 3 dài 55 đến 90 từ, mục 4 dài 110 đến 140 từ nhưng lan man, lặp ý, không thêm nội dung.\n' +
    '- kem: lạc đề hoặc sai kiến thức căn bản, do dự, có từ đệm như người nói thật; 30 đến 50 từ.\n' +
    'Câu trả lời viết như lời nói của ứng viên thật, xưng "em", không nhắc tới mức chất lượng. ' +
    (english
      ? 'Vì là phỏng vấn tiếng Anh, toàn bộ câu hỏi và câu trả lời viết bằng tiếng Anh; ứng viên mức trung_binh và kem dùng tiếng Anh đơn giản, có lỗi nhỏ tự nhiên của người Việt.'
      : 'Viết bằng tiếng Việt có dấu.');
}

async function generateCell(position, level, type) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.ai.apiKey}` },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: buildUserPrompt(position, level, type) }],
      response_format: { type: 'json_object' },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'OpenAI lỗi');
  const items = JSON.parse(data.choices[0].message.content).items;
  if (!Array.isArray(items) || items.length !== TIERS.length) throw new Error('Sai số mục trả về');
  items.forEach((item, i) => {
    if (!String(item.question || '').trim() || !String(item.answer || '').trim()) throw new Error('Mục rỗng');
    if (item.quality !== TIERS[i]) throw new Error(`Sai thứ tự mức chất lượng ở mục ${i + 1}`);
  });
  return items;
}

mkdirSync(OUT_DIR, { recursive: true });
const results = existsSync(OUT_PATH) ? JSON.parse(readFileSync(OUT_PATH, 'utf8')) : [];
const doneCells = new Set(results.map((r) => `${r.position}|${r.level}|${r.type}`));
const cells = [];
for (const position of POSITIONS) for (const level of LEVELS) for (const type of TYPES) {
  if (!doneCells.has(`${position}|${level}|${type}`)) cells.push({ position, level, type });
}
console.log(`Mô hình sinh dữ liệu ${MODEL}; còn ${cells.length} ô cần sinh (${results.length} mẫu đã có).`);

let finished = 0;
await runPool(cells, async ({ position, level, type }) => {
  const items = await withRetry(() => generateCell(position, level, type), { label: `${position}-${level}-${type}`, delayMs: 3000 });
  items.forEach((item, i) => {
    results.push({
      id: `MR-${POSITION_CODES[position]}-${TYPE_CODES[type]}-${LEVEL_CODES[level]}-${String(i + 1).padStart(2, '0')}`,
      position,
      level,
      type,
      question: item.question.trim(),
      answer: item.answer.trim(),
      quality: item.quality,
      nguon: `tong_hop:${MODEL}`,
    });
  });
  finished++;
  writeFileSync(OUT_PATH, JSON.stringify(results, null, 2), 'utf8');
  if (finished % 6 === 0 || finished === cells.length) console.log(`  ${finished}/${cells.length} ô`);
}, 5);

results.sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(OUT_PATH, JSON.stringify(results, null, 2), 'utf8');
console.log(`Hoàn tất: ${results.length} mẫu tại ${OUT_PATH}`);
process.exit(0);
