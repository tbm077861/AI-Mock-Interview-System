import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client.js';
import { Spinner, Alert, CriteriaBar, ScoreBadge, ScoreRing, FallbackNote, Icon } from '../components/ui.jsx';
import CriteriaRadar from '../components/CriteriaRadar.jsx';
import BookmarkControl from '../components/BookmarkControl.jsx';

const CRITERIA = [
  { key: 'scoreKnowledge', label: 'Kiến thức', max: 30 },
  { key: 'scoreLogic', label: 'Tư duy & logic', max: 20 },
  { key: 'scoreCommunication', label: 'Giao tiếp', max: 20 },
  { key: 'scoreConfidence', label: 'Tự tin', max: 15 },
  { key: 'scorePractical', label: 'Tính thực tế', max: 15 },
];

const SUMMARY = [
  { key: 'strengths', label: 'Kỹ năng mạnh', icon: 'trophy', tone: 'bg-emerald-50 text-emerald-600', text: 'text-emerald-700' },
  { key: 'weaknesses', label: 'Cần cải thiện', icon: 'trendDown', tone: 'bg-amber-50 text-amber-600', text: 'text-amber-700' },
  { key: 'advice', label: 'Lời khuyên', icon: 'sparkles', tone: 'bg-brand-50 text-brand-600', text: 'text-slate-700' },
];

function criteriaAveragesOf(session) {
  const evals = session.questions.map((q) => q.answer?.evaluation).filter(Boolean);
  const averages = {};
  for (const c of CRITERIA) {
    averages[c.key] = evals.length
      ? Math.round((evals.reduce((s, e) => s + e[c.key], 0) / evals.length) * 10) / 10
      : 0;
  }
  return averages;
}

export default function SessionDetail() {
  const { id } = useParams();
  const [session, setSession] = useState(null);
  const [bookmarkMap, setBookmarkMap] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get(`/sessions/${id}`), api.get('/bookmarks').catch(() => ({ data: [] }))])
      .then(([sessionRes, bookmarkRes]) => {
        setSession(sessionRes.data);
        const map = {};
        for (const b of bookmarkRes.data) map[b.questionId] = b;
        setBookmarkMap(map);
      })
      .catch((e) => setError(e.response?.data?.message || 'Không tải được buổi.'));
  }, [id]);

  if (error) return <Alert>{error}</Alert>;
  if (!session || !bookmarkMap) return <Spinner label="Đang tải báo cáo…" />;

  const finished = session.status === 'finished';
  const averages = criteriaAveragesOf(session);

  function handlePrint() {
    const previousTitle = document.title;
    document.title = `bao-cao-phong-van-${session.position}-${session.level}-buoi-${session.id}`
      .toLowerCase()
      .replace(/\s+/g, '-');
    window.print();
    document.title = previousTitle;
  }

  return (
    <div className="print-compact mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Báo cáo buổi phỏng vấn</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <Icon name="briefcase" className="h-4 w-4" />
            {session.position} · {session.level} · {session.type}
          </p>
        </div>
        <div className="no-print flex items-center gap-2">
          {finished && (
            <button onClick={handlePrint} className="btn-outline">
              <Icon name="printer" className="h-4 w-4" />
              Tải PDF
            </button>
          )}
          {!finished && (
            <Link to={`/phong-van/${session.id}`} className="btn-primary">
              Tiếp tục phỏng vấn
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>

      {finished && (
        <div className="card">
          <div className="grid grid-cols-1 items-center gap-4 border-b border-slate-100 pb-6 sm:grid-cols-2">
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="text-sm font-medium text-slate-500">Điểm tổng kết</p>
              <ScoreRing value={session.overallScore} />
            </div>
            <div>
              <p className="mb-1 text-center text-sm font-medium text-slate-500">Trung bình 5 tiêu chí</p>
              <CriteriaRadar
                criteria={CRITERIA}
                height={230}
                series={[{ name: 'Buổi này', values: averages, color: '#0f766e' }]}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-5 pt-6 sm:grid-cols-3">
            {SUMMARY.map((s) => (
              <div key={s.key} className="flex items-start gap-3">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${s.tone}`}>
                  <Icon name={s.icon} className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
                  <p className={`mt-1 text-sm font-medium ${s.text}`}>{session[s.key] || '—'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="print-compact space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-900">Chi tiết từng câu</h2>
        {session.questions.map((q, idx) => {
          const ev = q.answer?.evaluation;
          const bm = bookmarkMap[q.id];
          return (
            <div key={q.id} className="card space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                    {idx + 1}
                  </span>
                  <p className="pt-0.5 font-medium text-slate-900">{q.content}</p>
                </div>
                {ev && <ScoreBadge total={ev.total} />}
              </div>
              {q.answer ? (
                <>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-3 text-sm text-slate-700">
                    <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      <Icon name={q.answer.mode === 'voice' ? 'mic' : 'chat'} className="h-3.5 w-3.5" />
                      Trả lời {q.answer.mode === 'voice' ? 'bằng giọng nói' : 'bằng văn bản'}
                    </span>
                    {q.answer.content}
                  </div>
                  {ev && (
                    <>
                      <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                        {CRITERIA.map((c) => (
                          <CriteriaBar key={c.key} label={c.label} value={ev[c.key]} max={c.max} />
                        ))}
                      </div>
                      <div className="flex items-start gap-2.5 rounded-lg border border-brand-100 bg-brand-50 px-3.5 py-2.5 text-sm text-slate-700">
                        <Icon name="sparkles" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                        <p>{ev.feedback}</p>
                      </div>
                      <FallbackNote evaluation={ev} />
                    </>
                  )}
                </>
              ) : (
                <p className="text-sm italic text-slate-400">Chưa trả lời câu này.</p>
              )}
              <BookmarkControl questionId={q.id} initialBookmarked={Boolean(bm)} initialNote={bm?.note || ''} />
            </div>
          );
        })}
      </div>

      <div className="no-print flex justify-center gap-3 pb-4">
        <Link to="/" className="btn-outline">Về tổng quan</Link>
        <Link to="/phong-van/moi" className="btn-primary">
          Luyện buổi mới
          <Icon name="arrowRight" className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
