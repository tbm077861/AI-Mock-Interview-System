import { test, expect } from '@playwright/test';
import {
  shot, trackConsoleErrors, apiCall, registerViaApi, createFinishedSession, login, PASSWORD, ADMIN_EMAIL, ADMIN_PASSWORD,
} from './helpers.js';

test.describe.configure({ mode: 'serial' });

test('người dùng thường: hồ sơ, ôn tập, so sánh và bị chặn khỏi khu quản trị', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const { email, token } = await registerViaApi('e2e2', 'Ứng Viên Đợt Hai');
  const sessionA = await createFinishedSession(token);
  await createFinishedSession(token);
  const detail = await apiCall('GET', `/sessions/${sessionA}`, null, token);
  await apiCall('POST', '/bookmarks', { questionId: detail.questions[0].id, note: 'Ôn lại phần tối ưu cơ sở dữ liệu trước buổi tới' }, token);

  await login(page, email, PASSWORD);
  await expect(page.locator('header').getByRole('link', { name: 'Quản trị', exact: true })).toHaveCount(0);

  await page.goto('/admin');
  await expect(page).not.toHaveURL(/\/admin/);
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();

  await page.goto('/profile');
  await expect(page.getByText('Hồ sơ cá nhân')).toBeVisible();
  await expect(page.getByText('Đổi mật khẩu').first()).toBeVisible();
  await shot(page, '10-ho-so');

  await page.goto('/review');
  await expect(page.getByText('Ôn lại phần tối ưu cơ sở dữ liệu trước buổi tới')).toBeVisible();
  await shot(page, '11-on-tap');

  await page.goto('/lich-su');
  await expect(page.getByRole('heading', { name: 'Lịch sử phỏng vấn' })).toBeVisible();
  await page.getByRole('button', { name: 'So sánh 2 buổi' }).click();
  const cards = page.locator('a[aria-pressed]');
  await cards.nth(0).click();
  await cards.nth(1).click();
  await page.locator('button:text-is("So sánh")').click();
  await expect(page.getByText('So sánh hai buổi phỏng vấn')).toBeVisible();
  await expect(page.getByText('Biểu đồ 5 tiêu chí')).toBeVisible();
  await shot(page, '12-so-sanh');

  expect(errors, 'không được có lỗi console').toEqual([]);
});

test('quản trị viên: thống kê, ngân hàng câu hỏi, người dùng', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.locator('header').getByRole('link', { name: 'Quản trị', exact: true })).toBeVisible();

  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Khu quản trị' })).toBeVisible();
  await expect(page.getByText('Buổi phỏng vấn 7 ngày gần nhất')).toBeVisible();
  await expect(page.getByText(/\d+ câu đã trả lời/)).toBeVisible();
  await shot(page, '13-admin-thong-ke');

  await page.goto('/admin/questions');
  await expect(page.getByText('Ngân hàng câu hỏi').first()).toBeVisible();
  await expect(page.locator('table tbody tr').first()).toBeVisible();
  await shot(page, '14-admin-cau-hoi');

  await page.goto('/admin/users');
  await expect(page.locator('table tbody tr').first()).toBeVisible();
  await shot(page, '15-admin-nguoi-dung');

  expect(errors, 'không được có lỗi console').toEqual([]);
});
