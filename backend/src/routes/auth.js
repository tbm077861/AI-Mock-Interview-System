import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { prisma } from '../lib/prisma.js';
import { signToken } from '../utils/jwt.js';
import { requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

// Giới hạn số lần thử đăng nhập/đăng ký theo IP để chống brute-force.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Bạn thao tác quá nhiều lần, vui lòng thử lại sau ít phút.' },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Bọc handler async để mọi lỗi được chuyển tới global error handler thay vì treo request.
function handle(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function publicUser(u) {
  return { id: u.id, email: u.email, fullName: u.fullName, role: u.role, createdAt: u.createdAt };
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

authRouter.post('/register', authLimiter, handle(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  const fullName = String(req.body?.fullName || '').trim();

  if (!email || !password || !fullName) {
    return res.status(400).json({ message: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.' });
  }
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ message: 'Email không đúng định dạng.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 6 ký tự.' });
  }

  const existed = await prisma.user.findUnique({ where: { email } });
  if (existed) {
    return res.status(409).json({ message: 'Email này đã được đăng ký.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const user = await prisma.user.create({ data: { email, passwordHash, fullName } });
    const token = signToken({ userId: user.id });
    return res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    // P2002: vi phạm ràng buộc unique (email) do tạo đồng thời.
    if (err && err.code === 'P2002') {
      return res.status(409).json({ message: 'Email này đã được đăng ký.' });
    }
    throw err;
  }
}));

authRouter.post('/login', authLimiter, handle(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!email || !password) {
    return res.status(400).json({ message: 'Vui lòng nhập email và mật khẩu.' });
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng.' });
  }
  const token = signToken({ userId: user.id });
  res.json({ token, user: publicUser(user) });
}));

authRouter.get('/me', requireAuth, handle(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
  res.json({ user: publicUser(user) });
}));

authRouter.put('/profile', requireAuth, handle(async (req, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  if (!fullName) {
    return res.status(400).json({ message: 'Họ tên không được để trống.' });
  }
  const user = await prisma.user.update({ where: { id: req.userId }, data: { fullName } });
  res.json({ user: publicUser(user) });
}));

authRouter.put('/password', requireAuth, handle(async (req, res) => {
  const currentPassword = req.body?.currentPassword;
  const newPassword = req.body?.newPassword;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.' });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
  }
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
  const matched = await bcrypt.compare(String(currentPassword), user.passwordHash);
  if (!matched) {
    return res.status(400).json({ message: 'Mật khẩu hiện tại không đúng.' });
  }
  const passwordHash = await bcrypt.hash(String(newPassword), 10);
  await prisma.user.update({ where: { id: req.userId }, data: { passwordHash } });
  res.json({ message: 'Đổi mật khẩu thành công.' });
}));
