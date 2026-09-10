// Chọn provider AI theo cấu hình .env. Mặc định là mock.
import { env } from '../config/env.js';
import { mockProvider } from './mockProvider.js';
import { llmProvider } from './llmProvider.js';

function pickProvider() {
  const p = env.ai.provider;
  if (p !== 'mock' && env.ai.apiKey) return llmProvider;
  return mockProvider;
}

export const ai = pickProvider();
