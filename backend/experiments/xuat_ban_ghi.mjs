import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { EXPERIMENTS_DIR, readArgs } from './thamso.mjs';

const args = readArgs();
const { prisma } = await import('../src/lib/prisma.js');
const { CRITERIA } = await import('../src/ai/constants.js');

const OUT_DIR = join(EXPERIMENTS_DIR, 'phien-gpt');
const RESULT_PATH = join(OUT_DIR, 'ban_ghi_phien.json');

async function pickSession() {
  if (args.buoi) {
    return prisma.interviewSession.findUnique({ where: { id: Number(args.buoi) } });
  }
  const candidates = await prisma.interviewSession.findMany({
    where: { status: 'finished' },
    orderBy: { endedAt: 'desc' },
    include: { questions: { include: { answer: { include: { evaluation: true } } } } },
    take: 50,
  });
  return candidates.find((s) => {
    const evaluations = s.questions.map((q) => q.answer?.evaluation).filter(Boolean);
    return evaluations.length >= 5 && evaluations.every((e) => e.scoredBy && e.scoredBy !== 'mock' && !e.isFallback);
  }) || null;
}

const picked = await pickSession();
if (!picked) {
  console.error('Không tìm thấy buổi đã kết thúc có từ 5 câu được chấm hoàn toàn bằng LLM. Hãy làm một buổi 5 câu với AI_PROVIDER=openai rồi chạy lại (hoặc truyền --buoi <id>).');
  await prisma.$disconnect();
  process.exit(1);
}

const session = await prisma.interviewSession.findUnique({
  where: { id: picked.id },
  include: { questions: { orderBy: { orderIndex: 'asc' }, include: { answer: { include: { evaluation: true } } } } },
});

const transcript = {
  buoiId: session.id,
  viTri: session.position,
  capDo: session.level,
  hinhThuc: session.type,
  batDau: session.startedAt,
  ketThuc: session.endedAt,
  diemTongKet: session.overallScore,
  diemManh: session.strengths,
  diemYeu: session.weaknesses,
  loiKhuyen: session.advice,
  cacCau: session.questions.filter((q) => q.answer).map((q) => ({
    thuTu: q.orderIndex,
    cauHoi: q.content,
    cheDo: q.answer.mode,
    cauTraLoi: q.answer.content,
    diem: Object.fromEntries(CRITERIA.map((c) => [c.key, q.answer.evaluation?.[c.key]])),
    tong: q.answer.evaluation?.total,
    nhanXet: q.answer.evaluation?.feedback,
    boCham: q.answer.evaluation?.scoredBy,
    duPhong: q.answer.evaluation?.isFallback,
  })),
};

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(RESULT_PATH, JSON.stringify(transcript, null, 2), 'utf8');
console.log(`Đã ghi ${RESULT_PATH}: buổi ${session.id}, ${transcript.cacCau.length} câu, bộ chấm ${[...new Set(transcript.cacCau.map((c) => c.boCham))].join(', ')}`);
await prisma.$disconnect();
process.exit(0);
