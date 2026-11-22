import { chromium } from '@playwright/test';
import { mkdirSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';
const EMAIL = process.env.GPT_EMAIL;
const PASSWORD = process.env.GPT_PASSWORD;
const SESSION_ID = process.env.GPT_SESSION_ID;
const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../screenshots');

if (!EMAIL || !PASSWORD || !SESSION_ID) {
  console.error('Cần đặt GPT_EMAIL, GPT_PASSWORD và GPT_SESSION_ID.');
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(`${BASE_URL}/dang-nhap`);
await page.fill('input[type="email"]', EMAIL);
await page.fill('input[type="password"]', PASSWORD);
await page.click('button:has-text("Đăng nhập")');
await page.locator('header').waitFor();

await page.goto(`${BASE_URL}/buoi/${SESSION_ID}`);
await page.getByRole('heading', { name: 'Báo cáo buổi phỏng vấn' }).waitFor();
await page.waitForLoadState('networkidle');
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT_DIR, 'gpt-00-toan-trang.png'), fullPage: true });

const cards = page.locator('div.card.space-y-4');
const count = await cards.count();
for (let i = 0; i < count; i++) {
  await cards.nth(i).screenshot({ path: path.join(OUT_DIR, `gpt-cau-${i + 1}.png`) });
}
const firstCardBox = await cards.first().boundingBox();
await page.screenshot({
  path: path.join(OUT_DIR, 'gpt-tong-ket.png'),
  clip: { x: 0, y: 0, width: 1280, height: Math.round(firstCardBox.y) },
  fullPage: true,
});

console.log(`Đã chụp ${count} thẻ câu hỏi và phần tổng kết vào ${OUT_DIR}; lỗi console: ${errors.length}`);
await browser.close();
process.exit(errors.length ? 1 : 0);
