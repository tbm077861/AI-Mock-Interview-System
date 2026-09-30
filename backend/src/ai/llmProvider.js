import { env } from '../config/env.js';
import { CRITERIA, languageOfType } from './constants.js';
import { mockProvider } from './mockProvider.js';

const DEFAULT_MODELS = {
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.5-flash',
  claude: 'claude-3-5-haiku-latest',
};

const LLM_TIMEOUT_MS = 25000;
const MAX_ANSWER_CHARS_IN_PROMPT = 800;

function truncate(text, max) {
  const value = String(text || '').trim();
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function warnFallback(fn, err) {
  console.warn(`[ai] ${fn}: LLM lỗi (${err?.message || err}) — dùng mock thay thế.`);
}

async function callLLM(system, user, { jsonMode = false } = {}) {
  const provider = env.ai.provider;
  const apiKey = env.ai.apiKey;
  const model = env.ai.model || DEFAULT_MODELS[provider];

  if (provider === 'openai') {
    const body = {
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.7,
    };
    if (jsonMode) body.response_format = { type: 'json_object' };
    const res = await fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || 'OpenAI lỗi');
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error('Phản hồi OpenAI rỗng');
    return text;
  }

  if (provider === 'gemini') {
    const generationConfig = { temperature: 0.7 };
    if (jsonMode) generationConfig.responseMimeType = 'application/json';
    if (/2\.5-flash/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || 'Gemini lỗi');
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
    if (!text) throw new Error('Phản hồi Gemini rỗng');
    return text;
  }

  if (provider === 'claude') {
    const res = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || 'Claude lỗi');
    const text = data?.content?.[0]?.text;
    if (!text) throw new Error('Phản hồi Claude rỗng');
    return text;
  }

  throw new Error(`Provider không hỗ trợ: ${provider}`);
}

function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Không tìm thấy JSON trong phản hồi LLM');
  return JSON.parse(text.slice(start, end + 1));
}

export const SCORING_RUBRIC = `RUBRIC CHẤM ĐIỂM (tổng tối đa 100):

1) scoreKnowledge — Kiến thức chuyên môn (0–30):
- Xuất sắc (24–30): trả lời đúng trọng tâm, khái niệm chính xác, có chiều sâu, nêu được cả trường hợp biên hoặc so sánh các phương án.
- Khá (16–23): nắm đúng kiến thức cốt lõi, còn thiếu chiều sâu hoặc bỏ sót một vài ý phụ.
- Trung bình (8–15): hiểu bề mặt, có ý đúng nhưng chung chung, lẫn lộn thuật ngữ hoặc thiếu ý quan trọng.
- Kém (0–7): sai kiến thức căn bản, lạc đề, hoặc gần như không có nội dung chuyên môn.

2) scoreLogic — Tư duy và logic (0–20):
- Xuất sắc (16–20): lập luận mạch lạc theo trình tự rõ (vấn đề → phân tích → kết luận), biết cân nhắc ưu nhược điểm.
- Khá (11–15): có mạch lập luận nhưng đôi chỗ nhảy ý hoặc thiếu bước giải thích trung gian.
- Trung bình (6–10): ý rời rạc, liệt kê không theo trình tự, ít giải thích vì sao.
- Kém (0–5): không có lập luận, trả lời cụt hoặc mâu thuẫn nội tại.

3) scoreCommunication — Giao tiếp (0–20):
- Xuất sắc (16–20): diễn đạt trôi chảy, câu cú rõ ràng, độ dài hợp lý, dễ theo dõi, biết mở–thân–kết.
- Khá (11–15): diễn đạt hiểu được, đôi chỗ dài dòng hoặc lủng củng nhẹ.
- Trung bình (6–10): câu tối nghĩa, quá ngắn hoặc lan man khiến người nghe khó nắm ý chính.
- Kém (0–5): diễn đạt rất kém, gần như không truyền đạt được thông tin.

4) scoreConfidence — Tự tin (0–15), đánh giá qua ngôn ngữ:
- Xuất sắc (12–15): giọng văn quyết đoán, khẳng định rõ quan điểm ("tôi sẽ", "cách tốt nhất là"), cấu trúc chắc chắn, không từ đệm.
- Khá (8–11): nhìn chung chắc chắn, thỉnh thoảng rào đón nhẹ ("có lẽ", "chắc là") hoặc 1–2 từ đệm.
- Trung bình (4–7): nhiều từ đệm ("ờ", "à", "kiểu như", "um"), câu do dự, vòng vo, hay tự phủ định.
- Kém (0–3): rất do dự, đầy từ đệm, câu bỏ lửng, thể hiện không nắm được điều mình nói.

5) scorePractical — Tính thực tế (0–15):
- Xuất sắc (12–15): có ví dụ hoặc trải nghiệm dự án cụ thể, nêu bối cảnh, hành động và kết quả đo được.
- Khá (8–11): có nhắc ví dụ hoặc kinh nghiệm nhưng còn sơ lược, thiếu kết quả cụ thể.
- Trung bình (4–7): chỉ nói lý thuyết chung, ví dụ mơ hồ kiểu "trong dự án của tôi" mà không có chi tiết.
- Kém (0–3): hoàn toàn không có yếu tố thực tế hoặc ví dụ sai lệch.

Nguyên tắc: chấm độc lập từng tiêu chí đúng khoảng điểm của mức phù hợp nhất; câu trả lời rỗng hoặc vô nghĩa nhận điểm ở mức Kém; không cộng điểm thương cảm.`;

const jsonSchemaLine = '{"scoreKnowledge":number,"scoreLogic":number,"scoreCommunication":number,"scoreConfidence":number,"scorePractical":number,"total":number,"feedback":"string"}';

export async function evaluateAnswerRaw({ question, answer, session }) {
  const language = languageOfType(session.type);
  const system = 'Bạn là giám khảo phỏng vấn nghiêm túc và công bằng tại Việt Nam. ' +
    'Chấm điểm câu trả lời của ứng viên theo đúng rubric dưới đây, khắt khe và nhất quán.\n\n' +
    SCORING_RUBRIC +
    '\n\nLuôn viết feedback bằng tiếng Việt có dấu (kể cả khi câu hỏi và câu trả lời bằng tiếng Anh): 2–4 câu, nêu điểm tốt, điểm thiếu và một gợi ý cải thiện cụ thể. ' +
    `Chỉ trả về JSON hợp lệ đúng dạng: ${jsonSchemaLine}`;
  const user = `Bối cảnh: vị trí ${session.position}, cấp độ ${session.level}, hình thức ${session.type}${language === 'en' ? ' (phỏng vấn tiếng Anh)' : ''}.\n` +
    `Câu hỏi: ${question}\n` +
    `Câu trả lời của ứng viên: ${answer}\n\n` +
    'Hãy chấm điểm theo rubric và trả về JSON.';
  const text = await callLLM(system, user, { jsonMode: true });
  const json = extractJson(text);
  const scores = {};
  for (const c of CRITERIA) {
    const raw = Number(json[c.key]);
    scores[c.key] = Number.isFinite(raw) ? Math.max(0, Math.min(c.max, raw)) : 0;
  }
  const total = Math.round(Object.values(scores).reduce((s, v) => s + v, 0) * 10) / 10;
  const feedback = String(json.feedback || '').trim() || 'Đã chấm điểm câu trả lời.';
  return { ...scores, total, feedback };
}

export const llmProvider = {
  name: `llm:${env.ai.provider}`,

  async generateNextQuestion({ session, history }) {
    try {
      const language = languageOfType(session.type);
      const transcript = (history || [])
        .map((q, i) => `${i + 1}. Hỏi: ${q.content}` + (q.answer ? `\n   Ứng viên trả lời: ${truncate(q.answer, MAX_ANSWER_CHARS_IN_PROMPT)}` : ''))
        .join('\n') || '(chưa có)';
      const hasAnswer = (history || []).some((q) => q.answer);
      const system = language === 'en'
        ? 'You are a professional interviewer conducting an English-speaking interview practice for a Vietnamese candidate. Ask questions in natural English only.'
        : 'Bạn là một người phỏng vấn chuyên nghiệp tại Việt Nam. Luôn đặt câu hỏi bằng tiếng Việt có dấu, tự nhiên như phỏng vấn thật.';
      const followUpRule = hasAnswer
        ? (language === 'en'
          ? 'Read the candidate\'s latest answer: if it is vague, missing a key point or mentions something worth probing (a project, a technology, a decision), ask a follow-up question that digs into it; otherwise move to a new topic. '
          : 'Đọc câu trả lời gần nhất của ứng viên: nếu còn mơ hồ, thiếu ý quan trọng hoặc nhắc tới điều đáng khai thác (dự án, công nghệ, quyết định đã đưa ra) thì hỏi dồn để đào sâu chính điểm đó; nếu đã đầy đủ thì chuyển sang chủ đề mới. ')
        : '';
      const user = `Vị trí ứng tuyển: ${session.position}. Cấp độ: ${session.level}. Hình thức phỏng vấn: ${session.type}.\n` +
        `Diễn biến buổi phỏng vấn:\n${transcript}\n\n` +
        followUpRule +
        (language === 'en'
          ? 'Ask exactly ONE next interview question in English, suited to the position and level, not overlapping with the questions already asked. Return only the question text, no preamble.'
          : 'Hãy đặt đúng MỘT câu hỏi phỏng vấn tiếp theo bằng tiếng Việt, bám sát vị trí và cấp độ, không trùng hoặc gần trùng các câu đã hỏi. Chỉ trả về đúng nội dung câu hỏi, không thêm lời dẫn, không đánh số.');
      const text = await callLLM(system, user);
      return text.trim().replace(/^["'\d.\-\s]+/, '').trim() || (await mockProvider.generateNextQuestion({ session, history }));
    } catch (err) {
      warnFallback('generateNextQuestion', err);
      return mockProvider.generateNextQuestion({ session, history });
    }
  },

  async evaluateAnswer({ question, answer, session }) {
    try {
      return await evaluateAnswerRaw({ question, answer, session });
    } catch (err) {
      warnFallback('evaluateAnswer', err);
      return mockProvider.evaluateAnswer({ question, answer, session });
    }
  },

  async generateSummary({ session, evaluations }) {
    if (!evaluations.length) {
      return mockProvider.generateSummary({ session, evaluations });
    }
    const overallScore = Math.round((evaluations.reduce((s, e) => s + e.total, 0) / evaluations.length) * 10) / 10;
    try {
      const avgLines = CRITERIA.map((c) => {
        const avg = evaluations.reduce((s, e) => s + e[c.key], 0) / evaluations.length;
        return `- ${c.label}: ${Math.round(avg * 10) / 10}/${c.max}`;
      }).join('\n');
      const system = 'Bạn là cố vấn nghề nghiệp tại Việt Nam, tổng kết buổi phỏng vấn thử cho ứng viên. ' +
        'Luôn viết bằng tiếng Việt có dấu, giọng khích lệ nhưng thẳng thắn. ' +
        'Chỉ trả về JSON hợp lệ đúng dạng: {"strengths":"string","weaknesses":"string","advice":"string"}';
      const user = `Buổi phỏng vấn: vị trí ${session.position}, cấp độ ${session.level}, hình thức ${session.type}, ${evaluations.length} câu đã chấm, điểm trung bình ${overallScore}/100.\n` +
        `Điểm trung bình từng tiêu chí:\n${avgLines}\n\n` +
        'Hãy tổng kết: strengths (2–3 điểm mạnh nổi bật, 1–2 câu), weaknesses (2–3 điểm cần cải thiện, 1–2 câu), advice (lời khuyên hành động cụ thể cho buổi sau, 2–3 câu). Trả về JSON.';
      const text = await callLLM(system, user, { jsonMode: true });
      const json = extractJson(text);
      const strengths = String(json.strengths || '').trim();
      const weaknesses = String(json.weaknesses || '').trim();
      const advice = String(json.advice || '').trim();
      if (!strengths || !weaknesses || !advice) throw new Error('Summary thiếu trường');
      return { overallScore, strengths, weaknesses, advice };
    } catch (err) {
      warnFallback('generateSummary', err);
      const fallback = await mockProvider.generateSummary({ session, evaluations });
      return { ...fallback, overallScore };
    }
  },
};
