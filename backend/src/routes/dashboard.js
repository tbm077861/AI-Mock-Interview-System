import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getDashboard, ServiceError } from '../services/interviewService.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get('/', async (req, res) => {
  try {
    res.json(await getDashboard(req.userId));
  } catch (err) {
    if (err instanceof ServiceError) {
      return res.status(err.status).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: 'Lỗi máy chủ.' });
  }
});
