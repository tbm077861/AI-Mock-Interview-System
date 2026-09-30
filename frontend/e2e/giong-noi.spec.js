import { test, expect } from '@playwright/test';
import { apiCall, registerViaApi, login, PASSWORD } from './helpers.js';

const SPOKEN_ANSWER =
  'Đầu tiên em sẽ phân tích yêu cầu, sau đó thiết kế cơ sở dữ liệu và API. Ví dụ trong dự án trước đây em đã tối ưu truy vấn bằng index.';

function installFakeSpeechRecognition(page, behaviour) {
  return page.addInitScript(({ behaviour, spoken }) => {
    class FakeSpeechRecognition {
      start() {
        setTimeout(() => {
          if (behaviour === 'deny') {
            this.onerror?.({ error: 'not-allowed' });
            this.onend?.();
            return;
          }
          const result = [{ transcript: spoken }];
          result.isFinal = true;
          this.onresult?.({ resultIndex: 0, results: [result] });
        }, 50);
      }
      stop() {
        setTimeout(() => this.onend?.(), 10);
      }
    }
    window.webkitSpeechRecognition = FakeSpeechRecognition;
    window.SpeechRecognition = FakeSpeechRecognition;
  }, { behaviour, spoken: SPOKEN_ANSWER });
}

async function openNewInterview(page) {
  const { email, token } = await registerViaApi('e2e_voice', 'Ứng Viên Giọng Nói');
  const session = await apiCall('POST', '/sessions', { position: 'Backend', level: 'Junior', type: 'Technical', totalQuestions: 3 }, token);
  await login(page, email, PASSWORD);
  await page.goto(`/phong-van/${session.id}`);
  await expect(page.getByText('Câu hỏi từ AI')).toBeVisible();
  return { token, sessionId: session.id };
}

test('trả lời bằng giọng nói, dừng mic rồi mới gửi vẫn lưu mode voice', async ({ page }) => {
  await installFakeSpeechRecognition(page, 'speak');
  const { token, sessionId } = await openNewInterview(page);

  await page.getByRole('button', { name: 'Trả lời bằng giọng nói' }).click();
  await expect(page.locator('#answer-input')).toHaveValue(SPOKEN_ANSWER);
  await page.getByRole('button', { name: /Đang nghe/ }).click();
  await expect(page.getByRole('button', { name: 'Trả lời bằng giọng nói' })).toBeVisible();
  await page.getByRole('button', { name: 'Gửi câu trả lời' }).click();
  await expect(page.getByText('Kết quả câu trả lời')).toBeVisible();

  const detail = await apiCall('GET', `/sessions/${sessionId}`, null, token);
  expect(detail.questions[0].answer.mode).toBe('voice');
});

test('gõ phím thì lưu mode text', async ({ page }) => {
  await installFakeSpeechRecognition(page, 'speak');
  const { token, sessionId } = await openNewInterview(page);

  await page.locator('#answer-input').fill(SPOKEN_ANSWER);
  await page.getByRole('button', { name: 'Gửi câu trả lời' }).click();
  await expect(page.getByText('Kết quả câu trả lời')).toBeVisible();

  const detail = await apiCall('GET', `/sessions/${sessionId}`, null, token);
  expect(detail.questions[0].answer.mode).toBe('text');
});

test('từ chối quyền micro thì hiển thị thông báo', async ({ page }) => {
  await installFakeSpeechRecognition(page, 'deny');
  await openNewInterview(page);

  await page.getByRole('button', { name: 'Trả lời bằng giọng nói' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'từ chối quyền dùng micro' })).toBeVisible();
});
