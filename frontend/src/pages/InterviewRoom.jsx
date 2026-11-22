import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/client.js';
import { Alert, Spinner, CriteriaBar, ScoreBadge, FallbackNote, Icon } from '../components/ui.jsx';
import BookmarkControl from '../components/BookmarkControl.jsx';
import { useSpeechRecognition, useTextToSpeech } from '../hooks/useSpeech.js';

const CRITERIA = [
  { key: 'scoreKnowledge', label: 'Kiến thức', max: 30 },
  { key: 'scoreLogic', label: 'Tư duy & logic', max: 20 },
  { key: 'scoreCommunication', label: 'Giao tiếp', max: 20 },
  { key: 'scoreConfidence', label: 'Tự tin', max: 15 },
  { key: 'scorePractical', label: 'Tính thực tế', max: 15 },
];

export default function InterviewRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [question, setQuestion] = useState(null);
  const [answer, setAnswer] = useState('');
  const [answeredCount, setAnsweredCount] = useState(0);
  const [evaluation, setEvaluation] = useState(null);
  const [answeredQuestion, setAnsweredQuestion] = useState(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [usedVoice, setUsedVoice] = useState(false);

  const lang = session?.type === 'English' ? 'en-US' : 'vi-VN';
  const speech = useSpeechRecognition(lang);
  const tts = useTextToSpeech(lang);
  const stopTts = tts.stop;

  useEffect(() => {
    stopTts();
  }, [question?.id, stopTts]);

  useEffect(() => {
    api
      .get(`/sessions/${id}`)
      .then((res) => {
        const s = res.data;
        if (s.status === 'finished') {
          navigate(`/buoi/${s.id}`, { replace: true });
          return;
        }
        setSession(s);
        const current = [...s.questions].reverse().find((q) => !q.answer);
        setQuestion(current);
        setAnsweredCount(s.questions.filter((q) => q.answer).length);
      })
      .catch((e) => setError(e.response?.data?.message || 'Không tải được buổi phỏng vấn.'));
  }, [id, navigate]);

  function toggleVoice() {
    if (speech.listening) {
      speech.stop();
    } else {
      speech.start((text) => {
        setUsedVoice(true);
        setAnswer((prev) => (prev ? `${prev} ${text}` : text));
      });
    }
  }

  async function handleSubmit() {
    if (!answer.trim()) return;
    setBusy(true);
    setError('');
    const mode = usedVoice ? 'voice' : 'text';
    speech.stop();
    tts.stop();
    try {
      const res = await api.post(`/sessions/${id}/answer`, { content: answer.trim(), mode });
      setAnsweredQuestion(question);
      setEvaluation(res.data.evaluation);
      setAnsweredCount(res.data.answeredCount);
      setDone(res.data.done);
      setQuestion(res.data.nextQuestion);
      setAnswer('');
      setUsedVoice(false);
    } catch (e) {
      setError(e.response?.data?.message || 'Không gửi được câu trả lời.');
    } finally {
      setBusy(false);
    }
  }

  function continueNext() {
    setEvaluation(null);
  }

  async function handleFinish({ early = false } = {}) {
    if (early && !window.confirm(`Bạn mới trả lời ${answeredCount}/${session.totalQuestions} câu. Kết thúc sớm và xem báo cáo?`)) return;
    setBusy(true);
    try {
      await api.post(`/sessions/${id}/finish`);
      navigate(`/buoi/${id}`);
    } catch (e) {
      setError(e.response?.data?.message || 'Không kết thúc được buổi.');
      setBusy(false);
    }
  }

  if (error && !session) return <Alert>{error}</Alert>;
  if (!session) return <Spinner label="Đang chuẩn bị phòng phỏng vấn…" />;

  const total = session.totalQuestions;
  const currentNumber = Math.min(answeredCount + 1, total);
  const progressPct = Math.round((answeredCount / total) * 100);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
              <Icon name="briefcase" className="h-4 w-4" />
            </span>
            <h1 className="font-display text-lg font-bold text-slate-900">
              {session.position} · {session.level} · {session.type}
            </h1>
          </div>
          <span className="badge bg-slate-100 text-slate-600">Câu {currentNumber}/{total}</span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <Alert>{error}</Alert>

      {evaluation && (
        <div className="card space-y-4 border-brand-200">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <Icon name="target" className="h-4 w-4" />
              </span>
              <h2 className="font-display font-semibold text-slate-900">Kết quả câu trả lời</h2>
            </div>
            <ScoreBadge total={evaluation.total} />
          </div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {CRITERIA.map((c) => (
              <CriteriaBar key={c.key} label={c.label} value={evaluation[c.key]} max={c.max} />
            ))}
          </div>
          <div className="flex items-start gap-2.5 rounded-lg border border-brand-100 bg-brand-50 px-3.5 py-3 text-sm text-slate-700">
            <Icon name="sparkles" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <p>{evaluation.feedback}</p>
          </div>
          <FallbackNote evaluation={evaluation} />
          {answeredQuestion && <BookmarkControl key={answeredQuestion.id} questionId={answeredQuestion.id} />}
          {done ? (
            <button onClick={() => handleFinish()} disabled={busy} className="btn-primary w-full">
              {busy ? 'Đang tổng kết…' : 'Kết thúc & xem báo cáo'}
            </button>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <button onClick={continueNext} className="btn-primary flex-1">
                Câu hỏi tiếp theo
                <Icon name="arrowRight" className="h-4 w-4" />
              </button>
              <button onClick={() => handleFinish({ early: true })} disabled={busy} className="btn-outline">
                {busy ? 'Đang tổng kết…' : 'Kết thúc sớm'}
              </button>
            </div>
          )}
        </div>
      )}

      {!evaluation && question && (
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-600 text-white">
              <Icon name="sparkles" className="h-5 w-5" />
            </span>
            <div className="flex-1 rounded-xl rounded-tl-sm border border-slate-200 bg-white p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">Câu hỏi từ AI</p>
                  <p className="mt-1.5 font-display text-lg font-semibold leading-relaxed text-slate-900">
                    {question.content}
                  </p>
                  {!tts.supported && (
                    <p className="mt-2 text-xs text-slate-400">Trình duyệt không hỗ trợ đọc câu hỏi thành tiếng.</p>
                  )}
                </div>
                {tts.supported && (
                  <button
                    type="button"
                    onClick={() => tts.toggle(question.content)}
                    aria-pressed={tts.speaking}
                    className={
                      tts.speaking
                        ? 'btn shrink-0 border border-brand-200 bg-brand-50 px-2.5 py-2 text-brand-700 hover:bg-brand-100'
                        : 'btn-ghost shrink-0 px-2.5 py-2'
                    }
                    title={tts.speaking ? 'Dừng đọc' : 'AI đọc câu hỏi'}
                  >
                    <Icon name={tts.speaking ? 'speakerOff' : 'speaker'} className="h-4 w-4" />
                    <span className="hidden sm:inline">{tts.speaking ? 'Dừng đọc' : 'Nghe câu hỏi'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex-1 rounded-xl rounded-tr-sm border border-slate-200 bg-white p-5 shadow-card">
              <label className="label" htmlFor="answer-input">Câu trả lời của bạn</label>
              <textarea
                id="answer-input"
                className="input min-h-[140px] resize-y"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Nhập câu trả lời, hoặc bấm “Trả lời bằng giọng nói” để nói…"
              />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {speech.supported && (
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={speech.listening ? 'btn bg-red-500 text-white hover:bg-red-600' : 'btn-outline'}
                  >
                    <Icon name="mic" className="h-4 w-4" />
                    {speech.listening ? 'Đang nghe… bấm để dừng' : 'Trả lời bằng giọng nói'}
                  </button>
                )}
                {speech.listening && (
                  <span className="flex items-center gap-1.5 text-sm text-red-500">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                    Hãy nói, AI đang ghi lại…
                  </span>
                )}
                <button onClick={handleSubmit} disabled={busy || !answer.trim()} className="btn-primary ml-auto">
                  {busy ? (
                    'Đang chấm điểm…'
                  ) : (
                    <>
                      Gửi câu trả lời
                      <Icon name="send" className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
              {speech.listening && speech.interim && (
                <p className="mt-2 text-sm italic text-slate-500">{speech.interim}</p>
              )}
              {speech.error && (
                <p role="alert" className="mt-2 text-sm text-red-600">{speech.error}</p>
              )}
              {answeredCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleFinish({ early: true })}
                  disabled={busy}
                  className="mt-3 text-sm font-medium text-slate-500 underline-offset-2 hover:text-slate-700 hover:underline"
                >
                  Kết thúc sớm và xem báo cáo ({answeredCount} câu đã trả lời)
                </button>
              )}
              {!speech.supported && (
                <p className="mt-2 text-xs text-slate-400">
                  Trình duyệt không hỗ trợ nhận giọng nói. Bạn vẫn có thể trả lời bằng cách gõ.
                </p>
              )}
            </div>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-200 text-slate-600">
              <Icon name="user" className="h-5 w-5" />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
