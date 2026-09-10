import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import { Spinner, Alert, ScoreBadge, Icon, EmptyState } from '../components/ui.jsx';

function BookmarkCard({ bookmark, onRemoved }) {
  const [note, setNote] = useState(bookmark.note || '');
  const [savedNote, setSavedNote] = useState(bookmark.note || '');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function saveNote() {
    setBusy(true);
    try {
      await api.post('/bookmarks', { questionId: bookmark.questionId, note: note.trim() });
      setSavedNote(note.trim());
      setEditing(false);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm('Xóa câu hỏi này khỏi danh sách ôn tập?')) return;
    setBusy(true);
    try {
      await api.delete(`/bookmarks/${bookmark.questionId}`);
      onRemoved(bookmark.questionId);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <Icon name="bookmarkCheck" className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-medium text-slate-900">{bookmark.question}</p>
            <Link
              to={`/buoi/${bookmark.session.id}`}
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              <Icon name="briefcase" className="h-3.5 w-3.5" />
              {bookmark.session.position} · {bookmark.session.level} · {bookmark.session.type}
              <Icon name="chevronRight" className="h-3 w-3" />
            </Link>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {bookmark.answer?.total != null && <ScoreBadge total={bookmark.answer.total} />}
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="btn-ghost px-2 py-2 text-red-500 hover:bg-red-50 hover:text-red-600"
            title="Xóa bookmark"
          >
            <Icon name="trash" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {bookmark.answer ? (
        <div className="rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-3 text-sm text-slate-700">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Câu trả lời của bạn
          </span>
          {bookmark.answer.content}
        </div>
      ) : (
        <p className="text-sm italic text-slate-400">Bạn chưa trả lời câu này.</p>
      )}

      {bookmark.answer?.feedback && (
        <div className="flex items-start gap-2.5 rounded-lg border border-brand-100 bg-brand-50 px-3.5 py-2.5 text-sm text-slate-700">
          <Icon name="sparkles" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <p>{bookmark.answer.feedback}</p>
        </div>
      )}

      <div className="border-t border-slate-100 pt-3">
        {editing ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="input max-w-sm px-3 py-1.5 text-sm"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú ngắn để ôn lại…"
              maxLength={200}
            />
            <button type="button" onClick={saveNote} disabled={busy} className="btn-primary px-3 py-1.5 text-xs">
              Lưu
            </button>
            <button type="button" onClick={() => setEditing(false)} className="btn-ghost px-3 py-1.5 text-xs">
              Hủy
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Icon name="pencil" className="h-3.5 w-3.5 text-slate-400" />
            {savedNote ? (
              <span className="italic text-slate-600">“{savedNote}”</span>
            ) : (
              <span className="italic text-slate-400">Chưa có ghi chú.</span>
            )}
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="font-medium text-brand-600 hover:text-brand-700"
            >
              {savedNote ? 'Sửa ghi chú' : 'Thêm ghi chú'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Review() {
  const [bookmarks, setBookmarks] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/bookmarks')
      .then((res) => setBookmarks(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Không tải được danh sách ôn tập.'));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!bookmarks) return <Spinner label="Đang tải danh sách ôn tập…" />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Ôn tập</h1>
        <p className="mt-1 text-sm text-slate-500">
          {bookmarks.length > 0
            ? `${bookmarks.length} câu hỏi đã lưu để ôn lại`
            : 'Những câu hỏi bạn đánh dấu sẽ nằm ở đây'}
        </p>
      </div>

      {bookmarks.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bookmark"
            title="Chưa có câu hỏi nào được lưu"
            description="Trong lúc phỏng vấn hoặc khi xem báo cáo, bấm “Lưu để ôn lại” ở câu hỏi bạn muốn luyện thêm — chúng sẽ xuất hiện tại đây."
            action={
              <Link to="/lich-su" className="btn-outline">
                Xem lịch sử phỏng vấn
              </Link>
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {bookmarks.map((b) => (
            <BookmarkCard
              key={b.id}
              bookmark={b}
              onRemoved={(qid) => setBookmarks((prev) => prev.filter((x) => x.questionId !== qid))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
