// Seed dữ liệu demo: 1 tài khoản mẫu + 1 buổi phỏng vấn đã hoàn thành
// để Dashboard và Lịch sử có sẵn dữ liệu khi demo. Chạy: npm run seed
import bcrypt from 'bcryptjs';
import { prisma } from './lib/prisma.js';
import { CRITERIA, POSITIONS, LEVELS } from './ai/constants.js';
import { listAllBankEntries } from './ai/questionBank.js';

const DEMO_EMAIL = 'demo@phongvan.ai';
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@phongvan.ai';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';

// Bộ điểm mẫu cho 3 câu trả lời (theo thứ tự CRITERIA: 30/20/20/15/15)
const SAMPLE = [
  { scores: [18.0, 12.0, 12.0, 9.0, 7.5], feedback: 'Câu trả lời còn ngắn, nên bổ sung ví dụ thực tế và trình bày mạch lạc hơn.' },
  { scores: [27.0, 18.0, 17.0, 13.0, 13.5], feedback: 'Lập luận mạch lạc, có dẫn chứng thực tế, dùng thuật ngữ chuyên môn phù hợp.' },
  { scores: [25.5, 17.0, 16.0, 12.0, 12.0], feedback: 'Trình bày tốt, có cấu trúc rõ ràng; nên tự tin hơn khi diễn đạt.' },
];
const QUESTIONS = [
  'Bạn hãy giới thiệu ngắn gọn về bản thân.',
  'Vì sao cần đánh Index trong cơ sở dữ liệu? Đánh Index sai có thể gây hại gì?',
  'Làm thế nào để xử lý đồng thời nhiều request và tránh race condition?',
];

function totalOf(scores) {
  return Math.round(scores.reduce((s, v) => s + v, 0) * 10) / 10;
}

async function seedAdmin() {
  const adminPasswordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { role: 'admin' },
    create: { email: ADMIN_EMAIL, passwordHash: adminPasswordHash, fullName: 'Quản trị viên', role: 'admin' },
  });
  const passwordHint = process.env.SEED_ADMIN_PASSWORD ? '(mat khau lay tu SEED_ADMIN_PASSWORD)' : '/ Admin@123 (mat khau demo, dat SEED_ADMIN_PASSWORD khi trien khai that)';
  console.log('[seed] Tai khoan admin:', ADMIN_EMAIL, passwordHint);
}

async function seedBankQuestions() {
  const existing = await prisma.bankQuestion.count();
  if (existing > 0) {
    console.log('[seed] Ngan hang cau hoi da co', existing, 'cau, bo qua.');
    return;
  }
  const entries = listAllBankEntries(POSITIONS, LEVELS);
  const result = await prisma.bankQuestion.createMany({ data: entries, skipDuplicates: true });
  console.log('[seed] Da them', result.count, 'cau hoi vao ngan hang.');
}

async function main() {
  await seedAdmin();
  await seedBankQuestions();

  const passwordHash = await bcrypt.hash('123456', 10);
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: { email: DEMO_EMAIL, passwordHash, fullName: 'Ứng Viên Demo' },
  });

  // Xóa buổi cũ của user demo để seed lại sạch
  await prisma.interviewSession.deleteMany({ where: { userId: user.id } });

  const totals = SAMPLE.map((s) => totalOf(s.scores));
  const overall = Math.round((totals.reduce((s, v) => s + v, 0) / totals.length) * 10) / 10;

  const session = await prisma.interviewSession.create({
    data: {
      userId: user.id,
      position: 'Backend',
      level: 'Fresher',
      type: 'Technical',
      status: 'finished',
      totalQuestions: 3,
      overallScore: overall,
      strengths: 'Tư duy & logic, Tính thực tế',
      weaknesses: 'Giao tiếp, Tự tin',
      advice: 'Nền tảng ổn. Hãy trả lời có cấu trúc và bổ sung dẫn chứng cụ thể hơn.',
      endedAt: new Date(),
    },
  });

  for (let i = 0; i < QUESTIONS.length; i++) {
    const q = await prisma.question.create({
      data: { sessionId: session.id, orderIndex: i + 1, content: QUESTIONS[i] },
    });
    const a = await prisma.answer.create({
      data: { questionId: q.id, content: 'Câu trả lời mẫu của ứng viên cho câu hỏi này.', mode: 'text' },
    });
    const s = SAMPLE[i];
    const data = { answerId: a.id, total: totalOf(s.scores), feedback: s.feedback };
    CRITERIA.forEach((c, idx) => { data[c.key] = s.scores[idx]; });
    await prisma.evaluation.create({ data });
  }

  console.log('[seed] Xong. Tai khoan demo:', DEMO_EMAIL, '/ 123456 | overallScore =', overall);
}

main()
  .catch((e) => { console.error('[seed] Loi:', e); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
