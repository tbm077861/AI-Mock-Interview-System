import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api/client.js';
import { Spinner, Alert, Icon, ScoreBadge } from '../components/ui.jsx';
import CriteriaRadar from '../components/CriteriaRadar.jsx';

function fmtDate(d) {
  return new Date(d).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SessionColumn({ entry, tag, color }) {
  const s = entry.session;
  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="badge" style={{ backgroundColor: `${color}1a`, color }}>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
          {tag}
        </span>
        <ScoreBadge total={entry.overallScore} />
      </div>
      <div>
        <p className="font-display font-semibold text-slate-900">
          {s.position} · {s.level} · {s.type}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
          <Icon name="clock" className="h-3.5 w-3.5" />
          {fmtDate(s.startedAt)}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
          <Icon name="chatDots" className="h-3.5 w-3.5" />
          {s.totalQuestions} câu hỏi
        </p>
      </div>
      <Link
        to={`/buoi/${s.id}`}
        className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        Xem báo cáo chi tiết
        <Icon name="chevronRight" className="h-4 w-4" />
      </Link>
    </div>
  );
}

function DeltaCell({ value }) {
  if (value > 0) {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
        <Icon name="arrowUp" className="h-3.5 w-3.5" />
        +{value}
      </span>
    );
  }
  if (value < 0) {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-red-600">
        <Icon name="arrowDown" className="h-3.5 w-3.5" />
        {value}
      </span>
    );
  }
  return <span className="font-medium text-slate-400">0</span>;
}

export default function CompareSessions() {
  const [params] = useSearchParams();
  const a = params.get('a');
  const b = params.get('b');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!a || !b) {
      setError('Thiếu thông tin buổi phỏng vấn cần so sánh.');
      return;
    }
    api
      .get('/sessions/compare', { params: { a, b } })
      .then((res) => setData(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Không so sánh được hai buổi.'));
  }, [a, b]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Alert>{error}</Alert>
        <Link to="/lich-su" className="btn-outline">
          <Icon name="chevronLeft" className="h-4 w-4" />
          Về lịch sử
        </Link>
      </div>
    );
  }
  if (!data) return <Spinner label="Đang so sánh hai buổi…" />;

  const COLOR_A = '#0f766e';
  const COLOR_B = '#d97706';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">So sánh hai buổi phỏng vấn</h1>
          <p className="mt-1 text-sm text-slate-500">Đối chiếu điểm số và 5 tiêu chí giữa hai buổi đã hoàn thành</p>
        </div>
        <Link to="/lich-su" className="btn-outline">
          <Icon name="chevronLeft" className="h-4 w-4" />
          Về lịch sử
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SessionColumn entry={data.a} tag="Buổi A" color={COLOR_A} />
        <SessionColumn entry={data.b} tag="Buổi B" color={COLOR_B} />
      </div>

      <div className="card">
        <div className="mb-2 flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <Icon name="target" className="h-4 w-4" />
          </span>
          <h2 className="font-display text-lg font-semibold text-slate-900">Biểu đồ 5 tiêu chí</h2>
        </div>
        <CriteriaRadar
          criteria={data.criteria}
          height={320}
          series={[
            { name: 'Buổi A', values: data.a.criteriaAverages, color: COLOR_A },
            { name: 'Buổi B', values: data.b.criteriaAverages, color: COLOR_B },
          ]}
        />
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wider text-slate-400">
              <th className="px-5 py-3.5">Tiêu chí</th>
              <th className="px-5 py-3.5 text-right">Buổi A</th>
              <th className="px-5 py-3.5 text-right">Buổi B</th>
              <th className="px-5 py-3.5 text-right">Chênh lệch (B − A)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-slate-100 bg-brand-50/50">
              <td className="px-5 py-3 font-semibold text-slate-900">Điểm tổng kết</td>
              <td className="px-5 py-3 text-right font-semibold text-slate-800">{data.a.overallScore}/100</td>
              <td className="px-5 py-3 text-right font-semibold text-slate-800">{data.b.overallScore}/100</td>
              <td className="px-5 py-3 text-right">
                <DeltaCell value={data.delta.overallScore} />
              </td>
            </tr>
            {data.criteria.map((c) => (
              <tr key={c.key} className="border-b border-slate-100 last:border-0">
                <td className="px-5 py-3 text-slate-600">{c.label}</td>
                <td className="px-5 py-3 text-right text-slate-800">
                  {data.a.criteriaAverages[c.key]}/{c.max}
                </td>
                <td className="px-5 py-3 text-right text-slate-800">
                  {data.b.criteriaAverages[c.key]}/{c.max}
                </td>
                <td className="px-5 py-3 text-right">
                  <DeltaCell value={data.delta.criteria[c.key]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
