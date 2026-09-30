import { test, expect } from '@playwright/test';
import { shot, trackConsoleErrors, GOOD_ANSWER, PASSWORD } from './helpers.js';

test.describe.configure({ mode: 'serial' });

test('ứng viên: đăng ký, phỏng vấn 3 câu, xem báo cáo, lịch sử và tổng quan', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const email = `e2e_${Date.now()}@example.com`;

  await page.goto('/dang-nhap');
  await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeVisible();
  await expect(page.locator('input[type="email"]')).toBeVisible();
  await shot(page, '01-dang-nhap');

  await page.goto('/dang-ky');
  await page.fill('input[placeholder="Nguyễn Văn A"]', 'Ứng Viên Demo');
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', PASSWORD);
  await shot(page, '02-dang-ky');
  await page.getByRole('button', { name: 'Đăng ký' }).click();

  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  await expect(page.getByText('Chưa có dữ liệu tiến bộ')).toBeVisible();
  await shot(page, '03-dashboard-rong');

  await page.getByRole('link', { name: 'Bắt đầu phỏng vấn' }).first().click();
  await expect(page.getByRole('heading', { name: 'Tạo buổi phỏng vấn' })).toBeVisible();
  await shot(page, '04-tao-phong-van');

  await page.$eval('input[type="range"]', (el) => {
    const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setValue.call(el, '3');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.getByRole('button', { name: 'Bắt đầu phỏng vấn' }).click();

  await expect(page.getByText('Câu hỏi từ AI')).toBeVisible();
  await expect(page.getByText('Câu 1/3')).toBeVisible();
  await expect(page.getByText('Kết thúc sớm và xem báo cáo')).toHaveCount(0);
  await shot(page, '05-phong-van-cau-hoi');

  for (let i = 1; i <= 3; i++) {
    await page.locator('#answer-input').fill(GOOD_ANSWER);
    await page.getByRole('button', { name: 'Gửi câu trả lời' }).click();
    await expect(page.getByText('Kết quả câu trả lời')).toBeVisible();
    for (const label of ['Kiến thức', 'Tư duy & logic', 'Giao tiếp', 'Tự tin', 'Tính thực tế']) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
    if (i === 1) {
      await expect(page.getByRole('button', { name: 'Kết thúc sớm' })).toBeVisible();
      await shot(page, '06-phong-van-cham-diem');
    }
    if (i < 3) {
      await page.getByRole('button', { name: 'Câu hỏi tiếp theo' }).click();
      await expect(page.getByText(`Câu ${i + 1}/3`)).toBeVisible();
      await expect(page.getByText(/Kết thúc sớm và xem báo cáo \(\d+ câu đã trả lời\)/)).toBeVisible();
    }
  }
  await page.getByRole('button', { name: 'Kết thúc & xem báo cáo' }).click();

  await expect(page.getByRole('heading', { name: 'Báo cáo buổi phỏng vấn' })).toBeVisible();
  await expect(page.getByText('Điểm tổng kết')).toBeVisible();
  await expect(page.getByRole('button', { name: /Tải PDF/ })).toBeVisible();
  await shot(page, '07-bao-cao');

  await page.locator('header').getByText('Lịch sử').click();
  await expect(page.getByRole('heading', { name: 'Lịch sử phỏng vấn' })).toBeVisible();
  await shot(page, '08-lich-su');

  await page.locator('header').getByText('Tổng quan').click();
  await expect(page.getByText('Tiến bộ theo thời gian')).toBeVisible();
  await expect(page.getByText('Phân bố điểm theo năm tiêu chí')).toBeVisible();
  await expect(page.locator('.recharts-radar')).toBeVisible();
  await expect(page.locator('.recharts-line')).toBeVisible();
  await shot(page, '09-dashboard-co-du-lieu');

  expect(errors, 'không được có lỗi console').toEqual([]);
});

test('ứng viên: kết thúc sớm sau 1 câu trả lời', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const email = `e2e_som_${Date.now()}@example.com`;
  await page.goto('/dang-ky');
  await page.fill('input[placeholder="Nguyễn Văn A"]', 'Ứng Viên Kết Thúc Sớm');
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', PASSWORD);
  await page.getByRole('button', { name: 'Đăng ký' }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();

  await page.goto('/phong-van/moi');
  await page.getByRole('button', { name: 'Bắt đầu phỏng vấn' }).click();
  await page.locator('#answer-input').fill(GOOD_ANSWER);
  await page.getByRole('button', { name: 'Gửi câu trả lời' }).click();
  await expect(page.getByText('Kết quả câu trả lời')).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Kết thúc sớm' }).click();
  await expect(page.getByRole('heading', { name: 'Báo cáo buổi phỏng vấn' })).toBeVisible();
  await expect(page.getByText('Điểm tổng kết')).toBeVisible();

  expect(errors, 'không được có lỗi console').toEqual([]);
});
