// E2E: chạy toàn bộ luồng và chụp full-page screenshot mọi trang.
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const BASE = process.env.BASE_URL || 'http://localhost:5173';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOT_DIR = path.resolve(__dirname, '../../screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const GOOD_ANSWER =
  'Theo em, đây là một chủ đề quan trọng. Đầu tiên em sẽ phân tích yêu cầu, sau đó chia nhỏ bài toán thành các phần. ' +
  'Ví dụ trong dự án thực tế trước đây, em đã áp dụng cách tiếp cận này với cơ sở dữ liệu và API để tối ưu hệ thống, ' +
  'nhờ đó việc kiểm thử và bảo trì trở nên rõ ràng hơn. Vì vậy em tin rằng cách làm có cấu trúc sẽ mang lại kết quả tốt.';

let step = 0;
async function shot(page, name) {
  step += 1;
  const file = path.join(SHOT_DIR, `${String(step).padStart(2, '0')}-${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log('  shot:', path.basename(file));
}

async function run() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const email = `e2e_${Date.now()}@example.com`;
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  console.log('== E2E ==', BASE);

  // 1) Trang đăng nhập
  await page.goto(`${BASE}/dang-nhap`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Đăng nhập');
  await shot(page, 'dang-nhap');

  // 2) Trang đăng ký
  await page.goto(`${BASE}/dang-ky`, { waitUntil: 'networkidle' });
  await page.fill('input[placeholder="Nguyễn Văn A"]', 'Ứng Viên Demo');
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', '123456');
  await shot(page, 'dang-ky');
  await page.click('button:has-text("Đăng ký")');

  // 3) Dashboard rỗng
  await page.waitForSelector('text=Tổng quan');
  await shot(page, 'dashboard-rong');

  // 4) Tạo phỏng vấn
  await page.click('a:has-text("Bắt đầu phỏng vấn")');
  await page.waitForSelector('text=Tạo buổi phỏng vấn');
  await shot(page, 'tao-phong-van');

  // Giảm số câu xuống 3 cho nhanh
  await page.$eval('input[type="range"]', (el) => {
    const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    set.call(el, '3');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.click('button:has-text("Bắt đầu phỏng vấn")');

  // 5) Phòng phỏng vấn - câu hỏi
  await page.waitForSelector('text=Câu hỏi từ AI');
  await shot(page, 'phong-van-cau-hoi');

  let capturedEval = false;
  for (let i = 0; i < 6; i++) {
    const finishBtn = page.locator('button:has-text("Kết thúc & xem báo cáo")');
    const nextBtn = page.locator('button:has-text("Câu hỏi tiếp theo")');
    const textarea = page.locator('textarea');

    if (await textarea.count()) {
      await textarea.fill(GOOD_ANSWER);
      await page.click('button:has-text("Gửi câu trả lời")');
      await page.waitForSelector('text=Kết quả câu trả lời');
      if (!capturedEval) { await shot(page, 'phong-van-cham-diem'); capturedEval = true; }
    }
    if (await finishBtn.count()) {
      await finishBtn.click();
      break;
    } else if (await nextBtn.count()) {
      await nextBtn.click();
      await page.waitForSelector('text=Câu hỏi từ AI');
    }
  }

  // 7) Báo cáo
  await page.waitForSelector('text=Báo cáo buổi phỏng vấn');
  await page.waitForSelector('text=Điểm tổng kết');
  await shot(page, 'bao-cao');

  // 8) Lịch sử
  await page.click('header >> text=Lịch sử');
  await page.waitForSelector('text=Lịch sử phỏng vấn');
  await shot(page, 'lich-su');

  // 9) Dashboard có dữ liệu + biểu đồ
  await page.click('header >> text=Tổng quan');
  await page.waitForSelector('text=Tiến bộ theo thời gian');
  await page.waitForTimeout(800); // chờ biểu đồ render
  await shot(page, 'dashboard-co-du-lieu');

  await browser.close();
  console.log(`\nLoi console: ${errors.length}`);
  errors.slice(0, 5).forEach((e) => console.log('  -', e));
  console.log('Hoan tat E2E.');
}

run().catch((e) => { console.error('E2E loi:', e); process.exit(1); });
