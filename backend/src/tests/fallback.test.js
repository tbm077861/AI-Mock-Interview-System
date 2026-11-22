process.env.AI_PROVIDER = 'openai';
process.env.AI_API_KEY = 'sk-khoa-sai-de-kiem-thu-fallback';
process.env.AI_MODEL = 'gpt-4o-mini';

const { llmProvider } = await import('../ai/llmProvider.js');
const { CRITERIA } = await import('../ai/constants.js');

let pass = 0;
let fail = 0;
function check(name, ok) {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}`);
}

const warnings = [];
const originalWarn = console.warn;
console.warn = (...args) => {
  warnings.push(args.join(' '));
  originalWarn(...args);
};

const session = { position: 'Backend', level: 'Junior', type: 'Technical' };
const answer = 'Đầu tiên tôi phân tích truy vấn chậm, sau đó đánh index cho cột hay lọc. Ví dụ trong dự án trước, thời gian phản hồi API giảm từ 2 giây xuống 200ms.';

const evaluation = await llmProvider.evaluateAnswer({ question: 'Vì sao cần đánh index?', answer, session });
check('evaluateAnswer vẫn trả về điểm khi LLM lỗi', typeof evaluation.total === 'number' && evaluation.total > 0);
check('điểm đủ 5 tiêu chí và nằm trong khoảng cho phép', CRITERIA.every((c) => evaluation[c.key] >= 0 && evaluation[c.key] <= c.max));
check('điểm dự phòng được đánh dấu isFallback và ghi bộ chấm mock', evaluation.isFallback === true && evaluation.scoredBy === 'mock');
check('có log "[ai] evaluateAnswer ... dùng mock thay thế"', warnings.some((w) => w.includes('[ai] evaluateAnswer') && w.includes('dùng mock thay thế')));

const next = await llmProvider.generateNextQuestion({ session, history: [{ content: 'Vì sao cần đánh index?', answer }] });
check('generateNextQuestion vẫn trả về câu hỏi khi LLM lỗi', typeof next === 'string' && next.length > 0);
check('có log "[ai] generateNextQuestion ... dùng mock thay thế"', warnings.some((w) => w.includes('[ai] generateNextQuestion')));

const summary = await llmProvider.generateSummary({ session, evaluations: [evaluation] });
check('generateSummary vẫn trả về tổng kết khi LLM lỗi', summary.overallScore === evaluation.total && summary.advice.length > 0);

console.warn = originalWarn;
console.log(`\n== KET QUA: ${pass} pass / ${fail} fail ==`);
process.exit(fail ? 1 : 0);
