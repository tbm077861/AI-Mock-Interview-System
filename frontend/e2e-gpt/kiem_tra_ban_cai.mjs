import { chromium } from '@playwright/test';
import { mkdirSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const BASE_URL = process.env.BASE_URL || 'http://localhost:4300';
const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../screenshots');
const ANSWER = 'Theo em, đầu tiên cần phân tích yêu cầu, sau đó chia nhỏ bài toán. Ví dụ trong dự án thực tế trước đây, em đã áp dụng cách này với cơ sở dữ liệu và API để tối ưu hệ thống, nhờ đó việc kiểm thử trở nên rõ ràng hơn.';

mkdirSync(OUT_DIR, { recursive: true });
let pass = 0;
let fail = 0;
function check(name, ok) {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}`);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));

await page.goto(`${BASE_URL}/dang-nhap`);
check('trang đăng nhập hiển thị', await page.getByRole('button', { name: 'Đăng nhập' }).isVisible());
check('favicon là logo mới', (await page.locator('link[rel="icon"]').getAttribute('href')) === '/logo.svg');
await page.screenshot({ path: path.join(OUT_DIR, 'cai-dat-01-dang-nhap.png'), fullPage: true });

await page.fill('input[type="email"]', 'demo@phongvan.ai');
await page.fill('input[type="password"]', '123456');
await page.click('button:has-text("Đăng nhập")');
await page.getByRole('heading', { name: 'Tổng quan' }).waitFor();
check('đăng nhập tài khoản mẫu, vào Tổng quan có dữ liệu', await page.getByText('Tiến bộ theo thời gian').isVisible());
await page.waitForLoadState('networkidle');
await page.screenshot({ path: path.join(OUT_DIR, 'cai-dat-02-tong-quan.png'), fullPage: true });

await page.goto(`${BASE_URL}/phong-van/moi`);
await page.getByRole('button', { name: 'Bắt đầu phỏng vấn' }).click();
await page.getByText('Câu hỏi từ AI').waitFor();
await page.locator('#answer-input').fill(ANSWER);
await page.getByRole('button', { name: 'Gửi câu trả lời' }).click();
await page.getByText('Kết quả câu trả lời').waitFor();
check('tạo buổi, trả lời và nhận kết quả chấm', await page.getByText('Kiến thức', { exact: true }).first().isVisible());
await page.screenshot({ path: path.join(OUT_DIR, 'cai-dat-03-cham-diem.png'), fullPage: true });

const direct = await page.goto(`${BASE_URL}/lich-su`);
const historyShown = await page.getByRole('heading', { name: 'Lịch sử phỏng vấn' }).waitFor({ timeout: 10000 }).then(() => true, () => false);
check('tải lại trực tiếp một đường dẫn con vẫn trả về ứng dụng', direct.status() === 200 && historyShown);
await page.screenshot({ path: path.join(OUT_DIR, 'cai-dat-04-lich-su.png'), fullPage: true });
check('không có lỗi console', errors.length === 0);
if (errors.length) console.log(errors.join('\n'));

await browser.close();
console.log(`\n== KET QUA: ${pass} pass / ${fail} fail ==`);
process.exit(fail ? 1 : 0);
