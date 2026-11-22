import express from 'express';
import path from 'path';
import { existsSync } from 'fs';
import cors from 'cors';
import helmet from 'helmet';
import { env, validateEnv } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { authRouter } from './routes/auth.js';
import { sessionsRouter } from './routes/sessions.js';
import { dashboardRouter } from './routes/dashboard.js';
import { metaRouter } from './routes/meta.js';
import { adminRouter } from './routes/admin.js';
import { bookmarksRouter } from './routes/bookmarks.js';

validateEnv();

const app = express();

// Header bảo mật cơ bản. crossOriginResourcePolicy nới ra để API phục vụ frontend khác cổng.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

app.use(cors({
  origin(origin, cb) {
    if (!origin) return cb(null, true);
    if (!env.isProd && /^http:\/\/localhost:\d+$/.test(origin)) return cb(null, true);
    return cb(null, env.clientOrigin === origin);
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  const body = { ok: true };
  if (!env.isProd) body.ai = env.ai.provider; // chỉ lộ provider ở môi trường dev
  res.json(body);
});
app.use('/api/auth', authRouter);
app.use('/api/sessions', sessionsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/meta', metaRouter);
app.use('/api/admin', adminRouter);
app.use('/api/bookmarks', bookmarksRouter);

const frontendDist = process.env.FRONTEND_DIST;
if (frontendDist && existsSync(path.join(frontendDist, 'index.html'))) {
  app.use(express.static(frontendDist));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(frontendDist, 'index.html')));
}

app.use((req, res) => {
  console.warn(`[404] ${req.method} ${req.path}`);
  res.status(404).json({ message: 'Không tìm thấy tài nguyên.' });
});

// Global error handler: mọi lỗi async/sync rơi về đây thay vì làm treo/crash request.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err);
  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({ message: err.expose ? err.message : 'Lỗi máy chủ.' });
});

const server = app.listen(env.port, () => {
  console.log(`[backend] dang chay tai http://localhost:${env.port} (AI: ${env.ai.provider})`);
});

// Tắt máy chủ êm ái: đóng kết nối Prisma trước khi thoát.
async function shutdown(signal) {
  console.log(`[backend] nhận ${signal}, đang tắt…`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
