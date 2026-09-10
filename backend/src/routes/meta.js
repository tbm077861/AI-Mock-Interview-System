import { Router } from 'express';
import { POSITIONS, LEVELS, TYPES, CRITERIA, TYPE_LANGUAGES } from '../ai/constants.js';
import { ai } from '../ai/index.js';

export const metaRouter = Router();

// Cung cấp các lựa chọn cho form tạo phỏng vấn + provider AI đang dùng
metaRouter.get('/', (req, res) => {
  res.json({
    positions: POSITIONS,
    levels: LEVELS,
    types: TYPES,
    typeLanguages: TYPE_LANGUAGES,
    criteria: CRITERIA.map((c) => ({ key: c.key, label: c.label, max: c.max })),
    aiProvider: ai.name,
  });
});
