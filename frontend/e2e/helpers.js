import { expect } from '@playwright/test';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

export const API = process.env.API_URL || 'http://localhost:4300/api';
export const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@phongvan.ai';
export const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
export const PASSWORD = '123456';

export const GOOD_ANSWER =
  'Theo em, đây là một chủ đề quan trọng. Đầu tiên em sẽ phân tích yêu cầu, sau đó chia nhỏ bài toán thành các phần. ' +
  'Ví dụ trong dự án thực tế trước đây, em đã áp dụng cách tiếp cận này với cơ sở dữ liệu và API để tối ưu hệ thống, ' +
  'nhờ đó việc kiểm thử và bảo trì trở nên rõ ràng hơn. Vì vậy em tin rằng cách làm có cấu trúc sẽ mang lại kết quả tốt.';

const SHOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

export async function shot(page, name) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: true });
}

export function trackConsoleErrors(page) {
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

export async function apiCall(method, url, body, token) {
  const res = await fetch(`${API}${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

export async function registerViaApi(prefix, fullName = 'Ứng Viên Kiểm Thử') {
  const email = `${prefix}_${Date.now()}@example.com`;
  const reg = await apiCall('POST', '/auth/register', { fullName, email, password: PASSWORD });
  return { email, token: reg.token };
}

export async function createFinishedSession(token) {
  const session = await apiCall('POST', '/sessions', { position: 'Backend', level: 'Junior', type: 'Technical', totalQuestions: 3 }, token);
  for (let i = 0; i < 3; i++) {
    await apiCall('POST', `/sessions/${session.id}/answer`, { content: GOOD_ANSWER, mode: 'text' }, token);
  }
  await apiCall('POST', `/sessions/${session.id}/finish`, {}, token);
  return session.id;
}

export async function login(page, email, password) {
  await page.goto('/dang-nhap');
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button:has-text("Đăng nhập")');
  await expect(page.locator('header')).toBeVisible();
}
