// Xuất câu trả lời thật của sinh viên tham gia buổi thu dữ liệu (tài khoản svNN@khaosat.vn), đã bỏ email và họ tên,
// rồi tạo phiếu chấm mù đã xáo thứ tự cho hai người chấm. Chỉ đọc CSDL, không sửa dữ liệu.
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { EXPERIMENTS_DIR } from './thamso.mjs';
import { makeRng } from './thongke.mjs';

const { prisma } = await import('../src/lib/prisma.js');
const { CRITERIA } = await import('../src/ai/constants.js');
const { SCORING_RUBRIC } = await import('../src/ai/llmProvider.js');

const OUT_DIR = join(EXPERIMENTS_DIR, 'cau-tra-loi-that');
const DATA_PATH = join(OUT_DIR, 'cau_tra_loi_that.json');
const SHEET_PATH = join(OUT_DIR, 'phieu_cham_mu_that.csv');
const KEY_PATH = join(OUT_DIR, 'khoa_ma_phieu_that.json');
const GUIDE_PATH = join(OUT_DIR, 'HUONG_DAN_CHAM_THAT.md');
const EMAIL_PATTERN = /^sv(\d+)@khaosat\.vn$/i;

function csvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

const users = await prisma.user.findMany({
  where: { email: { endsWith: '@khaosat.vn' } },
  include: {
    sessions: {
      orderBy: { startedAt: 'asc' },
      include: { questions: { orderBy: { orderIndex: 'asc' }, include: { answer: { include: { evaluation: true } } } } },
    },
  },
});
const participants = users
  .filter((u) => EMAIL_PATTERN.test(u.email))
  .map((u) => ({ code: `SV${String(Number(u.email.match(EMAIL_PATTERN)[1])).padStart(2, '0')}`, sessions: u.sessions }))
  .sort((a, b) => a.code.localeCompare(b.code));

const items = [];
for (const { code, sessions } of participants) {
  sessions.forEach((session, sessionIndex) => {
    session.questions.forEach((question, questionIndex) => {
      if (!question.answer) return;
      const evaluation = question.answer.evaluation;
      items.push({
        id: `${code}-B${sessionIndex + 1}-C${questionIndex + 1}`,
        participant: code,
        position: session.position,
        level: session.level,
        type: session.type,
        sessionStatus: session.status,
        question: question.content,
        answer: question.answer.content,
        mode: question.answer.mode,
        answeredAt: question.answer.createdAt.toISOString(),
        live: evaluation
          ? {
            ...Object.fromEntries(CRITERIA.map((c) => [c.key, evaluation[c.key]])),
            total: evaluation.total,
            scoredBy: evaluation.scoredBy,
            isFallback: evaluation.isFallback,
          }
          : null,
      });
    });
  });
}

if (!items.length) {
  console.error('Chưa có buổi nào của tài khoản svNN@khaosat.vn có câu trả lời. Chạy lại lệnh này sau khi sinh viên làm xong.');
  await prisma.$disconnect();
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(DATA_PATH, JSON.stringify(items, null, 2), 'utf8');

const rng = makeRng(20261113);
const shuffled = [...items];
for (let i = shuffled.length - 1; i > 0; i--) {
  const j = Math.floor(rng() * (i + 1));
  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
}
const header = ['maPhieu', 'viTri', 'capDo', 'hinhThuc', 'cauHoi', 'cauTraLoi', ...CRITERIA.map((c) => `${c.key} (0-${c.max})`), 'ghiChu'];
const lines = [header.map(csvCell).join(',')];
const key = {};
shuffled.forEach((item, index) => {
  const sheetCode = `T${String(index + 1).padStart(3, '0')}`;
  key[sheetCode] = item.id;
  lines.push([sheetCode, item.position, item.level, item.type, item.question, item.answer, ...CRITERIA.map(() => ''), ''].map(csvCell).join(','));
});
writeFileSync(SHEET_PATH, '﻿' + lines.join('\r\n'), 'utf8');
writeFileSync(KEY_PATH, JSON.stringify(key, null, 2), 'utf8');
writeFileSync(GUIDE_PATH, [
  '# HƯỚNG DẪN CHẤM MÙ CÂU TRẢ LỜI THẬT',
  '',
  '1. Mở tệp `phieu_cham_mu_that.csv` bằng Excel hoặc Google Sheets. Mỗi dòng là một câu hỏi và câu trả lời thật của sinh viên; câu trả lời bằng giọng nói đã được trình duyệt chuyển thành chữ nên có thể có lỗi nhận dạng.',
  '2. Thứ tự các dòng đã được xáo trộn. Người chấm không được xem điểm của AI, điểm của người chấm khác hay tệp `khoa_ma_phieu_that.json`.',
  '3. Với mỗi dòng, đọc câu hỏi và câu trả lời, chọn mức phù hợp nhất cho từng tiêu chí theo rubric bên dưới rồi điền một **số nguyên** trong khoảng điểm của mức đó vào năm cột điểm. Không cần điền điểm tổng. Nếu câu trả lời có thông tin cá nhân (tên thật, số điện thoại, tên công ty), ghi vào cột ghiChu.',
  '4. Lưu dạng CSV UTF-8: người chấm A đặt tên `phieu_cham_that_a.csv`, người chấm B đặt tên `phieu_cham_that_b.csv`, rồi đặt vào thư mục `backend/experiments/cau-tra-loi-that/`.',
  '',
  '```',
  SCORING_RUBRIC,
  '```',
  '',
].join('\n'), 'utf8');

const voice = items.filter((i) => i.mode === 'voice').length;
const fallback = items.filter((i) => i.live?.isFallback).length;
const unscored = items.filter((i) => !i.live).length;
console.log(`Đã xuất ${items.length} câu trả lời của ${participants.length} sinh viên (${voice} câu bằng giọng nói, ${fallback} câu chấm dự phòng, ${unscored} câu chưa có điểm).`);
console.log(`Đã ghi ${DATA_PATH}`);
console.log(`Đã ghi ${SHEET_PATH} (gửi cho người chấm)`);
console.log(`Đã ghi ${GUIDE_PATH} (gửi cho người chấm)`);
console.log(`Đã ghi ${KEY_PATH} (không gửi tệp này cho người chấm)`);
await prisma.$disconnect();
process.exit(0);
