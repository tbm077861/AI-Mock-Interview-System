import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { ServiceError } from '../services/interviewService.js';
import { addBookmark, removeBookmark, listBookmarks } from '../services/bookmarkService.js';

export const bookmarksRouter = Router();
bookmarksRouter.use(requireAuth);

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

bookmarksRouter.get('/', handle((req) => listBookmarks(req.userId)));
bookmarksRouter.post('/', handle((req) => addBookmark(req.userId, req.body)));
bookmarksRouter.delete('/:questionId', handle((req) => removeBookmark(req.userId, req.params.questionId)));
