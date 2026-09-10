import { verifyToken } from '../utils/jwt.js';
import { prisma } from '../lib/prisma.js';

// Yêu cầu có JWT hợp lệ trong header Authorization: Bearer <token>
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ message: 'Chưa đăng nhập.' });
  }
  try {
    const payload = verifyToken(token);
    if (!payload || !payload.userId) {
      return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ.' });
    }
    req.userId = payload.userId;
    next();
  } catch (err) {
    if (err && err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' });
    }
    return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ.' });
  }
}

export async function requireAdmin(req, res, next) {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Bạn không có quyền truy cập.' });
    }
    req.adminUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}
