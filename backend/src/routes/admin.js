import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { ServiceError } from '../services/interviewService.js';
import {
  listBankQuestions, createBankQuestion, updateBankQuestion, deleteBankQuestion,
  listUsers, deleteUser, getSystemStats,
} from '../services/adminService.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

function handle(fn) {
  return async (req, res) => {
    try {
      const data = await fn(req);
      res.json(data);
    } catch (err) {
      if (err instanceof ServiceError) return res.status(err.status).json({ message: err.message });
      console.error(err);
      res.status(500).json({ message: 'Lỗi máy chủ.' });
    }
  };
}

adminRouter.get('/questions', handle((req) => listBankQuestions(req.query)));
adminRouter.post('/questions', handle((req) => createBankQuestion(req.body)));
adminRouter.put('/questions/:id', handle((req) => updateBankQuestion(req.params.id, req.body)));
adminRouter.delete('/questions/:id', handle((req) => deleteBankQuestion(req.params.id)));

adminRouter.get('/users', handle(() => listUsers()));
adminRouter.delete('/users/:id', handle((req) => deleteUser(req.userId, req.params.id)));

adminRouter.get('/stats', handle(() => getSystemStats()));
