import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client.js';
import { Spinner, Alert, ScoreBadge, Icon, EmptyState } from '../components/ui.jsx';

function fmtDate(d) {
  return new Date(d).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function History() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState('');
  const [compareMode, setCompareMode] = useState(false);
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    api
      .get('/sessions')
      .then((res) => setSessions(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Không tải được lịch sử.'));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!sessions) return <Spinner label="Đang tải lịch sử…" />;

  const finishedCount = sessions.filter((s) => s.status === 'finished').length;

  function toggleCompareMode() {
    setCompareMode((v) => !v);
    setSelected([]);
  }

  function toggleSelect(id) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  function goCompare() {
    if (selected.length !== 2) return;
    navigate(`/lich-su/so-sanh?a=${selected[0]}&b=${selected[1]}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Lịch sử phỏng vấn</h1>
          <p className="mt-1 text-sm text-slate-500">Tổng cộng {sessions.length} buổi</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {finishedCount >= 2 && (
            <button onClick={toggleCompareMode} className={compareMode ? 'btn bg-slate-800 text-white hover:bg-slate-700' : 'btn-outline'}>
              <Icon name="scale" className="h-4 w-4" />
              {compareMode ? 'Hủy so sánh' : 'So sánh 2 buổi'}
            </button>
          )}
          <Link to="/phong-van/moi" className="btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Phỏng vấn mới
          </Link>
        </div>
      </div>

      {compareMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-brand-800">
            <Icon name="info" className="h-4 w-4 shrink-0" />
            Chọn 2 buổi đã hoàn thành để so sánh ({selected.length}/2 đã chọn)
          </p>
          <button onClick={goCompare} disabled={selected.length !== 2} className="btn-primary px-4 py-2">
            So sánh
            <Icon name="arrowRight" className="h-4 w-4" />
          </button>
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="history"
            title="Chưa có buổi phỏng vấn nào"
            description="Mỗi buổi luyện tập sẽ được lưu tại đây kèm điểm số và nhận xét chi tiết của AI."
            action={
              <Link to="/phong-van/moi" className="btn-primary">
                Bắt đầu ngay
              </Link>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {sessions.map((s) => {
            const finished = s.status === 'finished';
            const target = finished ? `/buoi/${s.id}` : `/phong-van/${s.id}`;
            const selectable = compareMode && finished;
            const isSelected = selected.includes(s.id);
            return (
              <Link
                key={s.id}
                to={target}
                onClick={(e) => {
                  if (compareMode) {
                    e.preventDefault();
                    if (finished) toggleSelect(s.id);
                  }
                }}
                aria-pressed={selectable ? isSelected : undefined}
                className={`card flex items-center justify-between gap-4 p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  isSelected
                    ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500'
                    : compareMode && !finished
                      ? 'cursor-not-allowed opacity-45'
                      : 'hover:border-brand-300 hover:bg-brand-50/40'
                }`}
              >
                <div className="flex min-w-0 items-center gap-4">
                  {selectable && (
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors ${
                        isSelected ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-transparent'
                      }`}
                    >
                      <Icon name="check" className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${
                      finished ? 'bg-brand-50 text-brand-600' : 'bg-amber-50 text-amber-600'
                    }`}
                  >
                    <Icon name={finished ? 'fileText' : 'clock'} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {s.position} · {s.level} · {s.type}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                      <Icon name="clock" className="h-3.5 w-3.5" />
                      {fmtDate(s.startedAt)} · {s._count.questions} câu hỏi
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {finished ? <ScoreBadge total={s.overallScore} /> : <span className="badge bg-amber-50 text-amber-700">Đang dở</span>}
                  {!compareMode && (
                    <span className="hidden items-center gap-1 text-sm font-medium text-brand-600 sm:flex">
                      {finished ? 'Xem báo cáo' : 'Tiếp tục'}
                      <Icon name="chevronRight" className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
