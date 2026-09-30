import { prisma } from '../lib/prisma.js';
import { ai } from '../ai/index.js';
import { POSITIONS, LEVELS, TYPES, CRITERIA } from '../ai/constants.js';

class ServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export { ServiceError };

function parseSessionId(sessionId) {
  const id = Number(sessionId);
  if (!Number.isInteger(id) || id <= 0) throw new ServiceError(404, 'Không tìm thấy buổi phỏng vấn.');
  return id;
}

export async function createSession(userId, body) {
  const { position, level, type } = body || {};
  let totalQuestions = Number(body?.totalQuestions) || 5;
  totalQuestions = Math.max(3, Math.min(10, totalQuestions));

  if (!POSITIONS.includes(position)) throw new ServiceError(400, 'Vị trí ứng tuyển không hợp lệ.');
  if (!LEVELS.includes(level)) throw new ServiceError(400, 'Cấp độ kinh nghiệm không hợp lệ.');
  if (!TYPES.includes(type)) throw new ServiceError(400, 'Hình thức phỏng vấn không hợp lệ.');

  const session = await prisma.interviewSession.create({
    data: { userId, position, level, type, totalQuestions },
  });

  const content = await ai.generateNextQuestion({ session, history: [] });
  await prisma.question.create({ data: { sessionId: session.id, orderIndex: 1, content } });

  return getSession(userId, session.id);
}

export async function submitAnswer(userId, sessionId, body) {
  const session = await loadOwnedSession(userId, sessionId);
  if (session.status !== 'in_progress') throw new ServiceError(400, 'Buổi phỏng vấn đã kết thúc.');

  const content = (body?.content || '').trim();
  const mode = body?.mode === 'voice' ? 'voice' : 'text';
  if (!content) throw new ServiceError(400, 'Câu trả lời không được để trống.');

  const questions = await prisma.question.findMany({
    where: { sessionId: session.id },
    orderBy: { orderIndex: 'asc' },
    include: { answer: true },
  });
  const current = [...questions].reverse().find((q) => !q.answer);
  if (!current) throw new ServiceError(400, 'Bạn đã trả lời hết các câu hỏi, hãy kết thúc buổi.');

  // Gọi AI ngoài transaction (có thể chậm/gọi mạng); chỉ ghi DB trong transaction.
  const scores = await ai.evaluateAnswer({ question: current.content, answer: content, session });

  const answeredCount = questions.filter((q) => q.answer).length + 1;
  const done = answeredCount >= session.totalQuestions;

  let nextContent = null;
  if (!done) {
    const history = questions.map((q) => ({
      content: q.content,
      answer: q.id === current.id ? content : q.answer?.content || null,
    }));
    nextContent = await ai.generateNextQuestion({ session, history });
  }

  // Ghi câu trả lời + điểm (+ câu hỏi tiếp theo) nguyên tử để tránh dữ liệu nửa vời khi lỗi/đua.
  const nextQuestion = await prisma.$transaction(async (tx) => {
    const answer = await tx.answer.create({ data: { questionId: current.id, content, mode } });
    await tx.evaluation.create({ data: { answerId: answer.id, ...scores } });
    if (done) return null;
    return tx.question.create({
      data: { sessionId: session.id, orderIndex: answeredCount + 1, content: nextContent },
    });
  });

  return {
    evaluation: scores,
    answeredCount,
    totalQuestions: session.totalQuestions,
    done,
    nextQuestion: nextQuestion ? { id: nextQuestion.id, orderIndex: nextQuestion.orderIndex, content: nextQuestion.content } : null,
  };
}

export async function finishSession(userId, sessionId) {
  const session = await loadOwnedSession(userId, sessionId);
  if (session.status === 'finished') return getSession(userId, sessionId);

  const evaluations = await prisma.evaluation.findMany({
    where: { answer: { question: { sessionId: session.id } } },
  });
  if (!evaluations.length) {
    throw new ServiceError(400, 'Hãy trả lời ít nhất một câu hỏi trước khi kết thúc buổi phỏng vấn.');
  }
  const summary = await ai.generateSummary({ session, evaluations });

  await prisma.interviewSession.update({
    where: { id: session.id },
    data: {
      status: 'finished',
      overallScore: summary.overallScore,
      strengths: summary.strengths,
      weaknesses: summary.weaknesses,
      advice: summary.advice,
      endedAt: new Date(),
    },
  });

  return getSession(userId, sessionId);
}

export async function getSession(userId, sessionId) {
  const session = await prisma.interviewSession.findFirst({
    where: { id: parseSessionId(sessionId), userId },
    include: {
      questions: {
        orderBy: { orderIndex: 'asc' },
        include: { answer: { include: { evaluation: true } } },
      },
    },
  });
  if (!session) throw new ServiceError(404, 'Không tìm thấy buổi phỏng vấn.');
  return session;
}

export async function listSessions(userId) {
  return prisma.interviewSession.findMany({
    where: { userId },
    orderBy: { startedAt: 'desc' },
    include: { _count: { select: { questions: true } } },
  });
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

async function buildCompareEntry(userId, sessionId) {
  const session = await prisma.interviewSession.findFirst({
    where: { id: parseSessionId(sessionId), userId },
  });
  if (!session) throw new ServiceError(404, 'Không tìm thấy buổi phỏng vấn.');
  if (session.status !== 'finished') {
    throw new ServiceError(400, 'Cả hai buổi phỏng vấn phải đã hoàn thành mới so sánh được.');
  }

  const evaluations = await prisma.evaluation.findMany({
    where: { answer: { question: { sessionId: session.id } } },
  });

  const criteriaAverages = {};
  for (const c of CRITERIA) {
    criteriaAverages[c.key] = evaluations.length
      ? round1(evaluations.reduce((s, e) => s + e[c.key], 0) / evaluations.length)
      : 0;
  }

  return {
    session: {
      id: session.id,
      position: session.position,
      level: session.level,
      type: session.type,
      totalQuestions: session.totalQuestions,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
    },
    overallScore: session.overallScore ?? 0,
    criteriaAverages,
  };
}

export async function compareSessions(userId, aId, bId) {
  if (!aId || !bId) throw new ServiceError(400, 'Vui lòng cung cấp đủ hai buổi phỏng vấn để so sánh.');
  if (String(aId) === String(bId)) throw new ServiceError(400, 'Hãy chọn hai buổi phỏng vấn khác nhau để so sánh.');

  const [a, b] = await Promise.all([
    buildCompareEntry(userId, aId),
    buildCompareEntry(userId, bId),
  ]);

  const deltaCriteria = {};
  for (const c of CRITERIA) {
    deltaCriteria[c.key] = round1(b.criteriaAverages[c.key] - a.criteriaAverages[c.key]);
  }

  return {
    a,
    b,
    delta: {
      overallScore: round1(b.overallScore - a.overallScore),
      criteria: deltaCriteria,
    },
    criteria: CRITERIA.map((c) => ({ key: c.key, label: c.label, max: c.max })),
  };
}

async function loadOwnedSession(userId, sessionId) {
  const session = await prisma.interviewSession.findFirst({ where: { id: parseSessionId(sessionId), userId } });
  if (!session) throw new ServiceError(404, 'Không tìm thấy buổi phỏng vấn.');
  return session;
}

export async function getDashboard(userId) {
  const sessions = await prisma.interviewSession.findMany({
    where: { userId },
    orderBy: { startedAt: 'asc' },
  });
  const finished = sessions.filter((s) => s.status === 'finished' && s.overallScore != null);

  const totalSessions = sessions.length;
  const finishedCount = finished.length;
  const avgScore = finishedCount
    ? Math.round((finished.reduce((s, x) => s + x.overallScore, 0) / finishedCount) * 10) / 10
    : 0;

  // Tiến bộ theo thời gian: điểm các buổi đã hoàn thành
  const progress = finished.map((s) => ({
    id: s.id,
    label: new Date(s.startedAt).toLocaleDateString('vi-VN'),
    score: s.overallScore,
    position: s.position,
    type: s.type,
  }));

  // Kỹ năng mạnh/yếu: tổng hợp từ điểm tiêu chí trung bình
  const evals = await prisma.evaluation.findMany({
    where: { answer: { question: { session: { userId, status: 'finished' } } } },
  });
  let strongest = '—';
  let weakest = '—';
  const criteriaAverages = {};
  if (evals.length) {
    for (const c of CRITERIA) {
      criteriaAverages[c.key] = Math.round((evals.reduce((s, e) => s + e[c.key], 0) / evals.length) * 10) / 10;
    }
    const ranked = CRITERIA
      .map((c) => ({ label: c.label, ratio: evals.reduce((s, e) => s + e[c.key], 0) / evals.length / c.max }))
      .sort((a, b) => b.ratio - a.ratio);
    strongest = ranked[0].label;
    weakest = ranked[ranked.length - 1].label;
  }

  return { totalSessions, finishedCount, avgScore, strongest, weakest, progress, criteriaAverages, criteria: CRITERIA };
}
