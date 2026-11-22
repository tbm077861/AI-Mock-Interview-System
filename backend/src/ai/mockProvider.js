// Provider mock: chạy được ngay, không cần API key.
// Sinh câu hỏi từ ngân hàng và chấm điểm bằng heuristic dựa trên nội dung trả lời.
import { CRITERIA, languageOfType } from './constants.js';
import { getQuestionBank } from './questionBank.js';
import { prisma } from '../lib/prisma.js';

const FILLER_WORDS = ['ờ', 'à', 'ừm', 'kiểu như', 'thì là', 'um', 'uh', 'ờm'];
const LOGIC_CONNECTORS = ['vì', 'bởi vì', 'do đó', 'nên', 'tuy nhiên', 'ngoài ra', 'đầu tiên', 'sau đó', 'cuối cùng', 'thứ nhất', 'thứ hai', 'because', 'therefore', 'however', 'first', 'then', 'finally'];
const PRACTICAL_HINTS = ['ví dụ', 'dự án', 'thực tế', 'từng', 'kinh nghiệm', 'trước đây', 'chúng tôi', 'tôi đã', 'for example', 'project', 'experience', 'in practice'];
const TECH_KEYWORDS = ['api', 'database', 'cơ sở dữ liệu', 'index', 'cache', 'react', 'state', 'component', 'sql', 'test', 'kiểm thử', 'thuật toán', 'tối ưu', 'hệ thống', 'docker', 'server', 'dữ liệu', 'model', 'service'];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function countOccurrences(text, words) {
  return words.reduce((sum, w) => (text.includes(w) ? sum + 1 : sum), 0);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const FILLER_PATTERNS = FILLER_WORDS.map(
  (w) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(w)}(?![\\p{L}\\p{N}])`, 'gu')
);

function countFillerWords(text) {
  return FILLER_PATTERNS.reduce((sum, pattern) => sum + (text.match(pattern) || []).length, 0);
}

async function pickBankQuestionFromDb(session, asked, language) {
  try {
    const candidates = await prisma.bankQuestion.findMany({
      where: {
        position: session.position,
        level: session.level,
        type: session.type,
        language,
        isActive: true,
      },
    });
    const fresh = candidates.filter((q) => !asked.has(q.content));
    if (!fresh.length) return null;
    return fresh[Math.floor(Math.random() * fresh.length)].content;
  } catch {
    return null;
  }
}

function analyze(answer) {
  const text = (answer || '').toLowerCase().trim();
  const words = text ? text.split(/\s+/).length : 0;
  const sentences = text ? text.split(/[.!?…]+/).filter((s) => s.trim().length > 0).length : 0;
  const fillers = countFillerWords(text);
  const connectors = countOccurrences(text, LOGIC_CONNECTORS);
  const practical = countOccurrences(text, PRACTICAL_HINTS);
  const tech = countOccurrences(text, TECH_KEYWORDS);
  return { words, sentences, fillers, connectors, practical, tech };
}

export const mockProvider = {
  name: 'mock',

  async generateNextQuestion({ session, history }) {
    const asked = new Set((history || []).map((q) => q.content));
    const language = languageOfType(session.type);

    const followUp = buildFollowUpQuestion(history, language);
    if (followUp && !asked.has(followUp)) return followUp;

    const fromDb = await pickBankQuestionFromDb(session, asked, language);
    if (fromDb) return fromDb;

    const bank = getQuestionBank(session.type, session.position);
    const next = bank.find((q) => !asked.has(q));
    if (next) return next;
    // Hết ngân hàng: sinh câu hỏi mở bám vị trí
    const order = (history || []).length + 1;
    if (language === 'en') {
      return `Extra question ${order}: Please share another real situation related to the ${session.position} position that you have handled.`;
    }
    return `Câu hỏi mở rộng ${order}: Hãy chia sẻ thêm một tình huống thực tế liên quan đến vị trí ${session.position} mà bạn từng xử lý.`;
  },

  async evaluateAnswer({ answer }) {
    // Phòng thủ: câu trả lời rỗng nhận 0 điểm thay vì điểm sàn do hệ số clamp tối thiểu.
    if (!String(answer || '').trim()) {
      const zero = {};
      for (const c of CRITERIA) zero[c.key] = 0;
      return { ...zero, total: 0, feedback: 'Bạn chưa cung cấp câu trả lời.', scoredBy: 'mock', isFallback: false };
    }

    const a = analyze(answer);

    // Các hệ số 0..1
    const lengthRatio = clamp(a.words / 90, 0.15, 1) * (a.words > 280 ? 0.85 : 1);
    const techRatio = clamp(a.tech / 4, 0, 1);
    const structureRatio = clamp(a.sentences / 3, 0.2, 1);
    const logicRatio = clamp(a.connectors / 3, 0.2, 1);
    const practicalRatio = clamp(a.practical / 2, 0.15, 1);
    const fillerPenalty = clamp(a.fillers * 0.12, 0, 0.35);

    const ratios = {
      scoreKnowledge: clamp(0.45 * techRatio + 0.55 * lengthRatio, 0, 1),
      scoreLogic: clamp(0.6 * logicRatio + 0.4 * structureRatio, 0, 1),
      scoreCommunication: clamp(0.6 * structureRatio + 0.4 * lengthRatio - fillerPenalty, 0, 1),
      scoreConfidence: clamp(0.7 * lengthRatio + 0.3 - fillerPenalty, 0, 1),
      scorePractical: clamp(0.7 * practicalRatio + 0.3 * lengthRatio, 0, 1),
    };

    const scores = {};
    for (const c of CRITERIA) {
      scores[c.key] = round1(ratios[c.key] * c.max);
    }
    const total = round1(Object.values(scores).reduce((s, v) => s + v, 0));

    return { ...scores, total, feedback: buildFeedback(a, scores, total), scoredBy: 'mock', isFallback: false };
  },

  async generateSummary({ evaluations }) {
    if (!evaluations.length) {
      return { overallScore: 0, strengths: '', weaknesses: '', advice: 'Chưa có câu trả lời nào được chấm.' };
    }
    const avg = {};
    for (const c of CRITERIA) {
      avg[c.key] = evaluations.reduce((s, e) => s + e[c.key], 0) / evaluations.length;
    }
    const overallScore = round1(evaluations.reduce((s, e) => s + e.total, 0) / evaluations.length);

    // Xếp hạng tiêu chí theo tỷ lệ đạt so với điểm tối đa
    const ranked = CRITERIA.map((c) => ({ label: c.label, ratio: avg[c.key] / c.max })).sort((a, b) => b.ratio - a.ratio);
    const strengths = ranked.slice(0, 2).map((r) => r.label).join(', ');
    const weaknesses = ranked.slice(-2).map((r) => r.label).join(', ');

    let advice;
    if (overallScore >= 80) advice = 'Phong độ rất tốt. Hãy duy trì và bổ sung thêm ví dụ thực tế để câu trả lời thuyết phục hơn.';
    else if (overallScore >= 60) advice = `Nền tảng ổn. Nên tập trung cải thiện: ${weaknesses}. Trả lời có cấu trúc và dẫn chứng cụ thể hơn.`;
    else advice = `Cần luyện tập thêm, đặc biệt là: ${weaknesses}. Trả lời dài hơn, có ví dụ và trình bày mạch lạc theo từng ý.`;

    return { overallScore, strengths, weaknesses, advice };
  },
};

const FOLLOW_UP_PREFIX = { vi: 'Hỏi thêm:', en: 'Follow-up:' };
const SHORT_ANSWER_WORDS = 25;

function buildFollowUpQuestion(history, language) {
  const last = (history || [])[history.length - 1];
  if (!last?.answer) return null;
  if (last.content.startsWith(FOLLOW_UP_PREFIX.vi) || last.content.startsWith(FOLLOW_UP_PREFIX.en)) return null;

  const a = analyze(last.answer);
  if (a.words >= SHORT_ANSWER_WORDS && a.practical > 0) return null;

  const topic = last.content.length > 120 ? `${last.content.slice(0, 117)}…` : last.content;
  if (language === 'en') {
    return a.words < SHORT_ANSWER_WORDS
      ? `${FOLLOW_UP_PREFIX.en} Your answer to "${topic}" was quite brief. Could you elaborate and walk me through your reasoning step by step?`
      : `${FOLLOW_UP_PREFIX.en} Regarding "${topic}", can you give a concrete example from a project you worked on and the result it produced?`;
  }
  return a.words < SHORT_ANSWER_WORDS
    ? `${FOLLOW_UP_PREFIX.vi} Câu trả lời của bạn cho "${topic}" còn khá ngắn. Bạn có thể trình bày chi tiết hơn và giải thích lập luận của mình không?`
    : `${FOLLOW_UP_PREFIX.vi} Với câu "${topic}", bạn có thể nêu một ví dụ cụ thể trong dự án đã làm và kết quả đạt được không?`;
}

function buildFeedback(a, scores, total) {
  const parts = [];
  if (a.words < 12) parts.push('Câu trả lời còn khá ngắn, nên triển khai chi tiết hơn.');
  else if (a.words > 220) parts.push('Câu trả lời dài, nên cô đọng vào ý chính.');
  else parts.push('Độ dài câu trả lời hợp lý.');

  if (a.connectors >= 2) parts.push('Lập luận có mạch, biết dùng từ nối.');
  else parts.push('Nên trình bày theo từng ý (đầu tiên, sau đó, vì vậy…) để rõ ràng hơn.');

  if (a.tech >= 2) parts.push('Có đề cập thuật ngữ chuyên môn phù hợp.');
  if (a.practical >= 1) parts.push('Có dẫn chứng/ví dụ thực tế, rất tốt.');
  else parts.push('Hãy bổ sung ví dụ thực tế để tăng sức thuyết phục.');

  if (a.fillers >= 2) parts.push('Hạn chế từ đệm (“ờ”, “à”, “kiểu như”) để tự tin hơn.');

  parts.push(`Tổng điểm câu này: ${total}/100.`);
  return parts.join(' ');
}
