import { prisma } from '../lib/prisma.js';
import { ServiceError } from './interviewService.js';

function parseQuestionId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ServiceError(404, 'Không tìm thấy câu hỏi.');
  return id;
}

export async function addBookmark(userId, body) {
  const questionId = parseQuestionId(body?.questionId);
  const note = body?.note != null ? String(body.note).trim() : null;

  const question = await prisma.question.findFirst({
    where: { id: questionId, session: { userId } },
  });
  if (!question) throw new ServiceError(404, 'Không tìm thấy câu hỏi.');

  const bookmark = await prisma.bookmark.upsert({
    where: { userId_questionId: { userId, questionId } },
    update: { note },
    create: { userId, questionId, note },
  });
  return bookmark;
}

export async function removeBookmark(userId, questionId) {
  const id = parseQuestionId(questionId);
  const deleted = await prisma.bookmark.deleteMany({ where: { userId, questionId: id } });
  if (!deleted.count) throw new ServiceError(404, 'Không tìm thấy bookmark.');
  return { message: 'Đã xóa bookmark.' };
}

export async function listBookmarks(userId) {
  const bookmarks = await prisma.bookmark.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      question: {
        include: {
          answer: { include: { evaluation: true } },
          session: { select: { id: true, position: true, level: true, type: true } },
        },
      },
    },
  });

  return bookmarks.map((b) => ({
    id: b.id,
    questionId: b.questionId,
    note: b.note,
    createdAt: b.createdAt,
    question: b.question.content,
    answer: b.question.answer
      ? {
        content: b.question.answer.content,
        total: b.question.answer.evaluation?.total ?? null,
        feedback: b.question.answer.evaluation?.feedback ?? null,
      }
      : null,
    session: b.question.session,
  }));
}
