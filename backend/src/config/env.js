import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

// JWT secret: bắt buộc ở production; ở dev sinh ngẫu nhiên nếu thiếu để tránh
// dùng chuỗi mặc định yếu (rủi ro bảo mật nếu lọt lên môi trường thật).
function resolveJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (isProd) {
    throw new Error('JWT_SECRET là bắt buộc và phải đủ mạnh ở môi trường production.');
  }
  console.warn('[env] JWT_SECRET chưa đặt — dùng secret ngẫu nhiên cho phiên dev này.');
  return crypto.randomBytes(32).toString('hex');
}

export const env = {
  isProd,
  port: Number(process.env.PORT) || 4300,
  jwtSecret: resolveJwtSecret(),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  ai: {
    provider: (process.env.AI_PROVIDER || 'mock').toLowerCase(),
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || '',
    // Chỉ dùng cho thực nghiệm với máy chủ tương thích OpenAI (ví dụ Ollama); để trống thì gọi OpenAI như cũ.
    baseUrl: process.env.AI_BASE_URL || '',
  },
};

// Kiểm tra cấu hình khi khởi động, cảnh báo sớm thay vì lỗi mơ hồ lúc chạy.
export function validateEnv() {
  const KNOWN_PROVIDERS = ['mock', 'openai', 'gemini', 'claude'];
  if (!Number.isInteger(env.port) || env.port < 1 || env.port > 65535) {
    throw new Error(`PORT không hợp lệ: ${process.env.PORT}`);
  }
  if (!KNOWN_PROVIDERS.includes(env.ai.provider)) {
    throw new Error(`AI_PROVIDER không hợp lệ: ${env.ai.provider} (cho phép: ${KNOWN_PROVIDERS.join(', ')})`);
  }
  if (env.ai.provider !== 'mock' && !env.ai.apiKey) {
    console.warn(`[env] AI_PROVIDER="${env.ai.provider}" nhưng thiếu AI_API_KEY — hệ thống sẽ tự dùng mock.`);
  }
}
