import { chromium } from '@playwright/test';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const BASE = process.env.BASE_URL || 'http://localhost:5173';
const API = process.env.API_URL || 'http://localhost:4300/api';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOT_DIR = path.resolve(__dirname, '../../screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const PASSWORD = '123456';
const GOOD_ANSWER =
  'Theo em, đây là một chủ đề quan trọng. Đầu tiên em sẽ phân tích yêu cầu, sau đó chia nhỏ bài toán thành các phần. ' +
  'Ví dụ trong dự án thực tế trước đây, em đã áp dụng cách tiếp cận này với cơ sở dữ liệu và API để tối ưu hệ thống, ' +
  'nhờ đó việc kiểm thử và bảo trì trở nên rõ ràng hơn. Vì vậy em tin rằng cách làm có cấu trúc sẽ mang lại kết quả tốt.';

async function apiCall(method, url, body, token) {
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

async function createFinishedSession(token) {
  const session = await apiCall('POST', '/sessions', {
    position: 'Backend',
    level: 'Junior',
    type: 'Technical',
    totalQuestions: 3,
  }, token);
  for (let i = 0; i < 3; i++) {
    await apiCall('POST', `/sessions/${session.id}/answer`, { content: GOOD_ANSWER, mode: 'text' }, token);
  }
  await apiCall('POST', `/sessions/${session.id}/finish`, {}, token);
  return session.id;
}

async function shot(page, name) {
  const file = path.join(SHOT_DIR, `${name}.png`);
  await page.waitForTimeout(700);
  await page.screenshot({ path: file, fullPage: true });
  console.log('  shot:', path.basename(file));
}

async function login(page, email, password) {
  await page.goto(`${BASE}/dang-nhap`, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button:has-text("Đăng nhập")');
  await page.waitForSelector('header');
}

async function run() {
  const email = `e2e2_${Date.now()}@example.com`;
  console.log('== Chuẩn bị dữ liệu qua API ==');
  const reg = await apiCall('POST', '/auth/register', {
    fullName: 'Ứng Viên Đợt Hai',
    email,
    password: PASSWORD,
  });
  const token = reg.token;
  const sessionA = await createFinishedSession(token);
  const sessionB = await createFinishedSession(token);
  console.log('  hai buổi finished:', sessionA, sessionB);

  const detail = await apiCall('GET', `/sessions/${sessionA}`, null, token);
  const firstQuestion = detail.questions[0];
  await apiCall('POST', '/bookmarks', {
    questionId: firstQuestion.id,
    note: 'Ôn lại phần tối ưu cơ sở dữ liệu trước buổi tới',
  }, token);
  console.log('  đã bookmark câu hỏi:', firstQuestion.id);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  console.log('== UI người dùng thường ==', BASE);
  await login(page, email, PASSWORD);

  const adminMenuCount = await page.locator('header >> text=Quản trị').count();
  if (adminMenuCount !== 0) throw new Error('LỖI: user thường vẫn thấy menu Quản trị!');
  console.log('  OK: user thường không thấy menu Quản trị');

  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Tổng quan');
  if (page.url().includes('/admin')) throw new Error('LỖI: user thường vào được /admin!');
  console.log('  OK: user thường vào /admin bị chuyển về trang chủ');

  await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Hồ sơ cá nhân');
  await page.waitForSelector('text=Đổi mật khẩu');
  await shot(page, '10-ho-so');

  await page.goto(`${BASE}/review`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Ôn tập');
  await page.waitForSelector('text=Ôn lại phần tối ưu cơ sở dữ liệu trước buổi tới');
  await shot(page, '11-on-tap');

  await page.goto(`${BASE}/lich-su`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Lịch sử phỏng vấn');
  await page.click('button:has-text("So sánh 2 buổi")');
  const cards = page.locator('a[aria-pressed]');
  await cards.nth(0).click();
  await cards.nth(1).click();
  await page.click('button:text-is("So sánh")');
  await page.waitForSelector('text=So sánh hai buổi phỏng vấn');
  await page.waitForSelector('text=Biểu đồ 5 tiêu chí');
  await shot(page, '12-so-sanh');

  await page.click('button:has-text("Đăng xuất")');
  await page.waitForSelector('text=Đăng nhập');

  console.log('== UI quản trị viên ==');
  await login(page, 'admin@phongvan.ai', 'Admin@123');
  await page.waitForSelector('header >> text=Quản trị');
  console.log('  OK: admin thấy menu Quản trị');

  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Khu quản trị');
  await page.waitForSelector('text=Buổi phỏng vấn 7 ngày gần nhất');
  await shot(page, '13-admin-thong-ke');

  await page.goto(`${BASE}/admin/questions`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Ngân hàng câu hỏi');
  await page.waitForSelector('table');
  await shot(page, '14-admin-cau-hoi');

  await page.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Người dùng');
  await page.waitForSelector('table');
  await shot(page, '15-admin-nguoi-dung');

  await browser.close();
  console.log(`\nLoi console: ${errors.length}`);
  errors.slice(0, 5).forEach((e) => console.log('  -', e));
  console.log('Hoan tat E2E dot 2.');
}

run().catch((e) => { console.error('E2E loi:', e); process.exit(1); });
