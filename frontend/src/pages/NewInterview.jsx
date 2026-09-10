import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client.js';
import { Alert, Spinner, Icon } from '../components/ui.jsx';

function OptionGroup({ label, options, value, onChange }) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            type="button"
            key={opt}
            onClick={() => onChange(opt)}
            aria-pressed={value === opt}
            className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
              value === opt
                ? 'border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500'
                : 'border-slate-300 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

const TYPE_META = {
  HR: { label: 'Phỏng vấn nhân sự (HR)', description: 'Con người, động lực, định hướng', icon: 'user' },
  Technical: { label: 'Phỏng vấn chuyên môn', description: 'Kiến thức kỹ thuật của vị trí', icon: 'code' },
  Behavioral: { label: 'Phỏng vấn hành vi', description: 'Tình huống và cách bạn xử lý', icon: 'chatDots' },
  English: { label: 'Phỏng vấn tiếng Anh', description: 'Hỏi đáp hoàn toàn bằng tiếng Anh', icon: 'globe' },
};

export default function NewInterview() {
  const navigate = useNavigate();
  const [meta, setMeta] = useState(null);
  const [position, setPosition] = useState('');
  const [level, setLevel] = useState('');
  const [type, setType] = useState('');
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api.get('/meta').then((res) => {
      setMeta(res.data);
      setPosition(res.data.positions[0]);
      setLevel(res.data.levels[0]);
      setType(res.data.types[0]);
    });
  }, []);

  async function handleStart() {
    setError('');
    setCreating(true);
    try {
      const res = await api.post('/sessions', { position, level, type, totalQuestions });
      navigate(`/phong-van/${res.data.id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tạo được buổi phỏng vấn.');
      setCreating(false);
    }
  }

  if (!meta) return <Spinner label="Đang tải lựa chọn…" />;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Tạo buổi phỏng vấn</h1>
        <p className="mt-1 text-sm text-slate-500">Chọn cấu hình để AI chuẩn bị câu hỏi phù hợp với bạn</p>
      </div>

      <div className="card space-y-6">
        <Alert>{error}</Alert>
        <OptionGroup label="Vị trí ứng tuyển" options={meta.positions} value={position} onChange={setPosition} />
        <OptionGroup label="Cấp độ kinh nghiệm" options={meta.levels} value={level} onChange={setLevel} />

        <div>
          <label className="label">Hình thức phỏng vấn</label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {meta.types.map((t) => {
              const m = TYPE_META[t] || { label: t, description: '', icon: 'chat' };
              const selected = type === t;
              const isEnglish = meta.typeLanguages?.[t] === 'en';
              return (
                <button
                  type="button"
                  key={t}
                  onClick={() => setType(t)}
                  aria-pressed={selected}
                  className={`flex items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                    selected
                      ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500'
                      : 'border-slate-300 bg-white hover:border-brand-300 hover:bg-brand-50'
                  }`}
                >
                  <span
                    className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                      selected ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Icon name={m.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={`text-sm font-semibold ${selected ? 'text-brand-700' : 'text-slate-800'}`}>
                        {m.label}
                      </span>
                      {isEnglish && (
                        <span className="badge shrink-0 bg-brand-600 px-1.5 py-0.5 text-[10px] text-white">EN</span>
                      )}
                    </span>
                    {m.description && <span className="mt-0.5 block text-xs text-slate-500">{m.description}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="label mb-0" htmlFor="total-questions">Số câu hỏi</label>
            <span className="badge bg-brand-50 text-brand-700">{totalQuestions} câu</span>
          </div>
          <input
            id="total-questions"
            type="range"
            min="3"
            max="10"
            value={totalQuestions}
            onChange={(e) => setTotalQuestions(Number(e.target.value))}
            className="w-full accent-brand-600"
          />
          <div className="flex justify-between text-xs text-slate-400">
            <span>3 câu · nhanh gọn</span>
            <span>10 câu · chuyên sâu</span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
          <Icon name="sparkles" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" />
          <span>
            AI hiện dùng: <span className="font-semibold text-slate-700">{meta.aiProvider}</span>. Bạn có thể cắm API key
            LLM thật trong file .env của backend.
          </span>
        </div>

        <button onClick={handleStart} disabled={creating} className="btn-primary w-full">
          {creating ? (
            'Đang chuẩn bị câu hỏi…'
          ) : (
            <>
              Bắt đầu phỏng vấn
              <Icon name="arrowRight" className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
