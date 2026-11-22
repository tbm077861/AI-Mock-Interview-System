import { test, expect } from '@playwright/test';
import { shot, trackConsoleErrors, registerViaApi, login, GOOD_ANSWER, PASSWORD } from './helpers.js';

const SLOW_RESPONSE_MS = 20000;

async function openNewInterview(page, prefix) {
  const { email } = await registerViaApi(prefix);
  await login(page, email, PASSWORD);
  await page.goto('/phong-van/moi');
  await page.getByRole('button', { name: 'Bắt đầu phỏng vấn' }).click();
  await expect(page.getByText('Câu hỏi từ AI')).toBeVisible();
}

test('chấm điểm chậm 20 giây vẫn hiển thị kết quả, không báo lỗi hết thời gian chờ', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await openNewInterview(page, 'e2e_cham');

  await page.route('**/api/sessions/*/answer', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SLOW_RESPONSE_MS));
    await route.continue();
  });

  await page.locator('#answer-input').fill(GOOD_ANSWER);
  const startedAt = Date.now();
  await page.getByRole('button', { name: 'Gửi câu trả lời' }).click();
  await expect(page.getByText('Kết quả câu trả lời')).toBeVisible({ timeout: SLOW_RESPONSE_MS + 20000 });
  expect(Date.now() - startedAt).toBeGreaterThanOrEqual(SLOW_RESPONSE_MS);
  await expect(page.getByText('Chấm dự phòng.')).toHaveCount(0);

  expect(errors, 'không được có lỗi console').toEqual([]);
});

test('câu được chấm dự phòng hiển thị nhãn Chấm dự phòng', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await openNewInterview(page, 'e2e_duphong');

  await page.route('**/api/sessions/*/answer', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.evaluation = { ...body.evaluation, isFallback: true, scoredBy: 'mock' };
    await route.fulfill({ response, json: body });
  });

  await page.locator('#answer-input').fill(GOOD_ANSWER);
  await page.getByRole('button', { name: 'Gửi câu trả lời' }).click();
  await expect(page.getByText('Kết quả câu trả lời')).toBeVisible();
  await expect(page.getByText('Chấm dự phòng.')).toBeVisible();
  await shot(page, '16-cham-du-phong');

  expect(errors, 'không được có lỗi console').toEqual([]);
});
