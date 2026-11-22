import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import api from '../../api/client.js';
import { Spinner, Alert, Icon } from '../../components/ui.jsx';

const tones = {
  brand: 'bg-brand-50 text-brand-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  slate: 'bg-slate-100 text-slate-600',
};

function StatCard({ icon, tone = 'brand', label, value, hint }) {
  return (
    <div className="card flex items-start gap-4 p-5">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-1 font-display text-2xl font-bold text-slate-900">{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      </div>
    </div>
  );
}

const tooltipStyle = {
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(4, 47, 46, 0.07)',
  fontSize: 13,
};

function fmtDay(iso) {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

function DistributionChart({ title, icon, data, dataKey, nameKey }) {
  return (
    <div className="card">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
          <Icon name={icon} className="h-4 w-4" />
        </span>
        <h2 className="font-display text-lg font-semibold text-slate-900">{title}</h2>
      </div>
      {data.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">Chưa có dữ liệu.</p>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
              <YAxis
                type="category"
                dataKey={nameKey}
                width={90}
                interval={0}
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip formatter={(v) => [`${v} buổi`, 'Số buổi']} contentStyle={tooltipStyle} cursor={{ fill: '#f0fdfa' }} />
              <Bar dataKey={dataKey} fill="#0f766e" radius={[0, 4, 4, 0]} barSize={18} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export default function AdminStats() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/stats')
      .then((res) => setStats(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Không tải được thống kê.'));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!stats) return <Spinner label="Đang tải thống kê hệ thống…" />;

  const last7 = stats.last7Days.map((d) => ({ ...d, label: fmtDay(d.date) }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon="users" tone="brand" label="Tổng người dùng" value={stats.totalUsers} />
        <StatCard icon="calendar" tone="slate" label="Tổng buổi phỏng vấn" value={stats.totalSessions} />
        <StatCard
          icon="check"
          tone="emerald"
          label="Buổi đã hoàn thành"
          value={stats.finishedSessions}
          hint={
            [
              stats.totalSessions ? `${Math.round((stats.finishedSessions / stats.totalSessions) * 100)}% tổng số buổi` : null,
              stats.totalAnswers != null ? `${stats.totalAnswers} câu đã trả lời` : null,
              stats.fallbackEvaluations != null ? `${stats.fallbackEvaluations} câu chấm dự phòng` : null,
            ].filter(Boolean).join(' · ') || undefined
          }
        />
        <StatCard icon="target" tone="amber" label="Điểm TB hệ thống" value={stats.avgScore} hint="trên thang 100" />
      </div>

      <div className="card">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <Icon name="barChart" className="h-4 w-4" />
          </span>
          <h2 className="font-display text-lg font-semibold text-slate-900">Buổi phỏng vấn 7 ngày gần nhất</h2>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={last7} margin={{ top: 10, right: 20, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v) => [`${v} buổi`, 'Số buổi']} contentStyle={tooltipStyle} cursor={{ fill: '#f0fdfa' }} />
              <Bar dataKey="count" fill="#115e59" radius={[4, 4, 0, 0]} barSize={36} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DistributionChart
          title="Phân bố theo vị trí"
          icon="briefcase"
          data={stats.sessionsByPosition}
          dataKey="count"
          nameKey="position"
        />
        <DistributionChart
          title="Phân bố theo hình thức"
          icon="chatDots"
          data={stats.sessionsByType}
          dataKey="count"
          nameKey="type"
        />
      </div>
    </div>
  );
}
