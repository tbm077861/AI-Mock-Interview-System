import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { EXPERIMENTS_DIR, TESTSET_PATH } from './thamso.mjs';
import { makeRng } from './thongke.mjs';

const OUT_DIR = join(EXPERIMENTS_DIR, 'nguoi-cham-2');
const SHEET_PATH = join(OUT_DIR, 'phieu_cham_mu.csv');
const KEY_PATH = join(OUT_DIR, 'khoa_ma_phieu.json');
const GUIDE_PATH = join(OUT_DIR, 'HUONG_DAN_CHAM.md');

const { CRITERIA } = await import('../src/ai/constants.js');
const { SCORING_RUBRIC } = await import('../src/ai/llmProvider.js');

function csvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

mkdirSync(OUT_DIR, { recursive: true });
const items = JSON.parse(readFileSync(TESTSET_PATH, 'utf8'));
const rng = makeRng(20261101);
const shuffled = [...items];
for (let i = shuffled.length - 1; i > 0; i--) {
  const j = Math.floor(rng() * (i + 1));
  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
}

const header = ['maPhieu', 'viTri', 'capDo', 'hinhThuc', 'cauHoi', 'cauTraLoi', ...CRITERIA.map((c) => `${c.key} (0-${c.max})`), 'ghiChu'];
const lines = [header.map(csvCell).join(',')];
const key = {};
shuffled.forEach((item, index) => {
  const code = `P${String(index + 1).padStart(2, '0')}`;
  key[code] = item.id;
  lines.push([code, item.position, item.level, item.type, item.question, item.answer, ...CRITERIA.map(() => ''), ''].map(csvCell).join(','));
});

writeFileSync(SHEET_PATH, '﻿' + lines.join('\r\n'), 'utf8');
writeFileSync(KEY_PATH, JSON.stringify(key, null, 2), 'utf8');
writeFileSync(GUIDE_PATH, [
  '# HƯỚNG DẪN CHẤM MÙ CHO NGƯỜI CHẤM THỨ HAI',
  '',
  '1. Mở tệp `phieu_cham_mu.csv` bằng Excel hoặc Google Sheets. Mỗi dòng là một cặp câu hỏi và câu trả lời của ứng viên.',
  '2. Thứ tự các dòng đã được xáo trộn và mã phiếu không cho biết nhóm chất lượng. Người chấm không được xem điểm của AI, điểm của người chấm thứ nhất hay tệp `khoa_ma_phieu.json`.',
  '3. Với mỗi dòng, đọc câu hỏi và câu trả lời, chọn mức phù hợp nhất cho từng tiêu chí theo rubric bên dưới rồi điền một số trong khoảng điểm của mức đó vào năm cột điểm. Không cần điền điểm tổng.',
  '4. Lưu lại đúng định dạng CSV với tên `phieu_cham_mu_da_cham.csv` trong cùng thư mục rồi chạy `npm run exp:nguoicham`.',
  '',
  '```',
  SCORING_RUBRIC,
  '```',
  '',
].join('\n'), 'utf8');

console.log(`Đã ghi ${SHEET_PATH} (${shuffled.length} phiếu)`);
console.log(`Đã ghi ${KEY_PATH} (không gửi tệp này cho người chấm)`);
console.log(`Đã ghi ${GUIDE_PATH}`);
process.exit(0);
