import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createSession, submitAnswer, finishSession, getSession, listSessions, compareSessions, ServiceError,
} from '../services/interviewService.js';

export const sessionsRouter = Router();
sessionsRouter.use(requireAuth);

function handle(fn) {
  return async (req, res) => {
    try {
      const data = await fn(req);
      res.json(data);
    } catch (err) {
      if (err instanceof ServiceError) return res.status(err.status).json({ message: err.message });
      if (err?.code === 'P2002') {
        return res.status(409).json({ message: 'Câu hỏi này vừa được trả lời ở một yêu cầu khác, hãy tải lại trang.' });
      }
      console.error(err);
      res.status(500).json({ message: 'Lỗi máy chủ.' });
    }
  };
}

sessionsRouter.get('/', handle((req) => listSessions(req.userId)));
sessionsRouter.post('/', handle((req) => createSession(req.userId, req.body)));
sessionsRouter.get('/compare', handle((req) => compareSessions(req.userId, req.query.a, req.query.b)));
sessionsRouter.get('/:id', handle((req) => getSession(req.userId, req.params.id)));
sessionsRouter.post('/:id/answer', handle((req) => submitAnswer(req.userId, req.params.id, req.body)));
sessionsRouter.post('/:id/finish', handle((req) => finishSession(req.userId, req.params.id)));
