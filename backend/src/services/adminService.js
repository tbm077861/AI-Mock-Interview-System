import { prisma } from '../lib/prisma.js';
import { POSITIONS, LEVELS, TYPES, LANGUAGES } from '../ai/constants.js';
import { ServiceError } from './interviewService.js';

function parseId(value, notFoundMessage) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ServiceError(404, notFoundMessage);
  return id;
}

function validateQuestionPayload(body) {
  const position = String(body?.position || '').trim();
  const level = String(body?.level || '').trim();
  const type = String(body?.type || '').trim();
  const content = String(body?.content || '').trim();
  const language = String(body?.language || 'vi').trim();

  if (!POSITIONS.includes(position)) throw new ServiceError(400, 'Vị trí ứng tuyển không hợp lệ.');
  if (!LEVELS.includes(level)) throw new ServiceError(400, 'Cấp độ kinh nghiệm không hợp lệ.');
  if (!TYPES.includes(type)) throw new ServiceError(400, 'Hình thức phỏng vấn không hợp lệ.');
  if (!content) throw new ServiceError(400, 'Nội dung câu hỏi không được để trống.');
  if (!LANGUAGES.includes(language)) throw new ServiceError(400, 'Ngôn ngữ câu hỏi không hợp lệ.');

  return { position, level, type, content, language };
}

export async function listBankQuestions(query) {
  const where = {};
  if (query?.position) where.position = String(query.position);
  if (query?.level) where.level = String(query.level);
  if (query?.type) where.type = String(query.type);
  if (query?.language) where.language = String(query.language);
  if (query?.isActive === 'true') where.isActive = true;
  if (query?.isActive === 'false') where.isActive = false;

  const page = Math.max(1, Number(query?.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query?.pageSize) || 20));

  const [total, items] = await Promise.all([
    prisma.bankQuestion.count({ where }),
    prisma.bankQuestion.findMany({
      where,
      orderBy: { id: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function createBankQuestion(body) {
  const data = validateQuestionPayload(body);
  return prisma.bankQuestion.create({ data });
}

export async function updateBankQuestion(id, body) {
  const questionId = parseId(id, 'Không tìm thấy câu hỏi trong ngân hàng.');
  const existed = await prisma.bankQuestion.findUnique({ where: { id: questionId } });
  if (!existed) throw new ServiceError(404, 'Không tìm thấy câu hỏi trong ngân hàng.');
  const data = validateQuestionPayload({ ...existed, ...body });
  if (typeof body?.isActive === 'boolean') data.isActive = body.isActive;
  return prisma.bankQuestion.update({ where: { id: questionId }, data });
}

export async function deleteBankQuestion(id) {
  const questionId = parseId(id, 'Không tìm thấy câu hỏi trong ngân hàng.');
  const existed = await prisma.bankQuestion.findUnique({ where: { id: questionId } });
  if (!existed) throw new ServiceError(404, 'Không tìm thấy câu hỏi trong ngân hàng.');
  await prisma.bankQuestion.update({ where: { id: questionId }, data: { isActive: false } });
  return { message: 'Đã ẩn câu hỏi khỏi ngân hàng.' };
}

export async function listUsers() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      createdAt: true,
      _count: { select: { sessions: true } },
    },
  });

  const averages = await prisma.interviewSession.groupBy({
    by: ['userId'],
    where: { status: 'finished', overallScore: { not: null } },
    _avg: { overallScore: true },
  });
  const avgByUser = new Map(averages.map((a) => [a.userId, a._avg.overallScore]));

  return users.map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    createdAt: u.createdAt,
    sessionCount: u._count.sessions,
    avgScore: avgByUser.has(u.id) ? Math.round(avgByUser.get(u.id) * 10) / 10 : null,
  }));
}

export async function deleteUser(adminUserId, id) {
  const userId = parseId(id, 'Không tìm thấy người dùng.');
  if (userId === adminUserId) throw new ServiceError(400, 'Không thể tự xóa tài khoản của chính mình.');
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new ServiceError(404, 'Không tìm thấy người dùng.');
  await prisma.user.delete({ where: { id: userId } });
  return { message: 'Đã xóa người dùng.' };
}

export async function getSystemStats() {
  const [totalUsers, totalSessions, finishedSessions, overall, byPosition, byType, totalAnswers, fallbackEvaluations] = await Promise.all([
    prisma.user.count(),
    prisma.interviewSession.count(),
    prisma.interviewSession.count({ where: { status: 'finished' } }),
    prisma.interviewSession.aggregate({
      where: { status: 'finished', overallScore: { not: null } },
      _avg: { overallScore: true },
    }),
    prisma.interviewSession.groupBy({ by: ['position'], _count: { _all: true } }),
    prisma.interviewSession.groupBy({ by: ['type'], _count: { _all: true } }),
    prisma.answer.count(),
    prisma.evaluation.count({ where: { isFallback: true } }),
  ]);

  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 6);
  const recentSessions = await prisma.interviewSession.findMany({
    where: { startedAt: { gte: since } },
    select: { startedAt: true },
  });

  const formatLocalDate = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const last7Days = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(since);
    day.setDate(since.getDate() + i);
    last7Days.push({ date: formatLocalDate(day), count: 0 });
  }
  const countByDate = new Map(last7Days.map((d) => [d.date, d]));
  for (const s of recentSessions) {
    const bucket = countByDate.get(formatLocalDate(new Date(s.startedAt)));
    if (bucket) bucket.count += 1;
  }

  return {
    totalUsers,
    totalSessions,
    finishedSessions,
    totalAnswers,
    fallbackEvaluations,
    avgScore: overall._avg.overallScore != null ? Math.round(overall._avg.overallScore * 10) / 10 : 0,
    sessionsByPosition: byPosition.map((p) => ({ position: p.position, count: p._count._all })),
    sessionsByType: byType.map((t) => ({ type: t.type, count: t._count._all })),
    last7Days,
  };
}
