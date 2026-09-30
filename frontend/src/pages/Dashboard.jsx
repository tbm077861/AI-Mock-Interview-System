import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../api/client.js';
import { Spinner, Alert, Icon, EmptyState } from '../components/ui.jsx';
import CriteriaRadar from '../components/CriteriaRadar.jsx';

const tones = {
  brand: 'bg-brand-50 text-brand-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  slate: 'bg-slate-100 text-slate-600',
};

function StatCard({ icon, tone = 'brand', label, value, hint }) {
  const isLongText = typeof value === 'string' && value.length > 8;
  return (
    <div className="card flex items-start gap-4 p-5">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p
          className={`mt-1 break-words font-display font-bold text-slate-900 ${
            isLongText ? 'text-lg leading-snug' : 'text-2xl'
          }`}
        >
          {value}
        </p>
        {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/dashboard')
      .then((res) => setData(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Không tải được dữ liệu.'));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner label="Đang tải tổng quan…" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Tổng quan</h1>
          <p className="mt-1 text-sm text-slate-500">Theo dõi tiến bộ luyện phỏng vấn của bạn</p>
        </div>
        <Link to="/phong-van/moi" className="btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          Bắt đầu phỏng vấn
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon="calendar"
          tone="brand"
          label="Tổng số buổi"
          value={data.totalSessions}
          hint={`${data.finishedCount} buổi đã hoàn thành`}
        />
        <StatCard icon="target" tone="slate" label="Điểm trung bình" value={data.avgScore} hint="trên thang 100" />
        <StatCard icon="trophy" tone="emerald" label="Kỹ năng mạnh nhất" value={data.strongest} />
        <StatCard icon="trendDown" tone="amber" label="Kỹ năng cần cải thiện" value={data.weakest} />
      </div>

      <div className="card">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <Icon name="trendUp" className="h-4 w-4" />
          </span>
          <h2 className="font-display text-lg font-semibold text-slate-900">Tiến bộ theo thời gian</h2>
        </div>
        {data.progress.length === 0 ? (
          <EmptyState
            icon="trendUp"
            title="Chưa có dữ liệu tiến bộ"
            description="Chưa có buổi phỏng vấn nào hoàn thành. Hãy bắt đầu buổi đầu tiên để thấy đường tiến bộ của bạn tại đây."
            action={
              <Link to="/phong-van/moi" className="btn-outline">
                Bắt đầu buổi đầu tiên
              </Link>
            }
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.progress} margin={{ top: 10, right: 20, bottom: 0, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(v) => [`${v}/100`, 'Điểm']}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(4, 47, 46, 0.07)',
                    fontSize: 13,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#0f766e"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0f766e', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {data.criteria && Object.keys(data.criteriaAverages || {}).length > 0 && (
        <div className="card">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
              <Icon name="target" className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">Phân bố điểm theo năm tiêu chí</h2>
              <p className="text-xs text-slate-500">Điểm trung bình mọi câu đã chấm, quy về % mức tối đa của từng tiêu chí</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <CriteriaRadar criteria={data.criteria} series={[{ name: 'Trung bình của bạn', values: data.criteriaAverages }]} />
            <ul className="space-y-3 self-center">
              {data.criteria.map((c) => (
                <li key={c.key} className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm">
                  <span className="text-slate-600">{c.label}</span>
                  <span className="font-semibold text-slate-900">
                    {data.criteriaAverages[c.key]}/{c.max}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
