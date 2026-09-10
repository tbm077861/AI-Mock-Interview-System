import { useState } from 'react';
import api from '../api/client.js';
import { Icon } from './ui.jsx';

export default function BookmarkControl({ questionId, initialBookmarked = false, initialNote = '', onRemoved }) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [note, setNote] = useState(initialNote || '');
  const [savedNote, setSavedNote] = useState(initialNote || '');
  const [showNote, setShowNote] = useState(false);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      if (bookmarked) {
        await api.delete(`/bookmarks/${questionId}`);
        setBookmarked(false);
        setShowNote(false);
        setNote('');
        setSavedNote('');
        if (onRemoved) onRemoved(questionId);
      } else {
        await api.post('/bookmarks', { questionId });
        setBookmarked(true);
      }
    } catch {
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  async function saveNote() {
    if (busy) return;
    setBusy(true);
    try {
      await api.post('/bookmarks', { questionId, note: note.trim() });
      setSavedNote(note.trim());
      setShowNote(false);
    } catch {
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <div className="no-print space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          aria-pressed={bookmarked}
          className={
            bookmarked
              ? 'btn border border-brand-200 bg-brand-50 px-3 py-1.5 text-brand-700 hover:bg-brand-100'
              : 'btn-outline px-3 py-1.5'
          }
        >
          <Icon name={bookmarked ? 'bookmarkCheck' : 'bookmark'} className="h-4 w-4" />
          {bookmarked ? 'Đã lưu để ôn lại' : 'Lưu để ôn lại'}
        </button>
        {bookmarked && (
          <button
            type="button"
            onClick={() => setShowNote((v) => !v)}
            className="btn-ghost px-2.5 py-1.5 text-xs"
          >
            <Icon name="pencil" className="h-3.5 w-3.5" />
            {savedNote ? 'Sửa ghi chú' : 'Thêm ghi chú'}
          </button>
        )}
        {bookmarked && savedNote && !showNote && (
          <span className="max-w-xs truncate text-xs italic text-slate-500">“{savedNote}”</span>
        )}
      </div>
      {bookmarked && showNote && (
        <div className="flex items-center gap-2">
          <input
            className="input max-w-xs px-3 py-1.5 text-xs"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú ngắn để ôn lại…"
            maxLength={200}
          />
          <button type="button" onClick={saveNote} disabled={busy} className="btn-primary px-3 py-1.5 text-xs">
            Lưu ghi chú
          </button>
        </div>
      )}
    </div>
  );
}
