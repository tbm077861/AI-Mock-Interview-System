import { NavLink } from 'react-router-dom';
import { Icon } from '../../components/ui.jsx';

const tabs = [
  { to: '/admin', label: 'Thống kê', icon: 'barChart', end: true },
  { to: '/admin/questions', label: 'Ngân hàng câu hỏi', icon: 'fileText' },
  { to: '/admin/users', label: 'Người dùng', icon: 'users' },
];

export default function AdminLayout({ children }) {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-white">
            <Icon name="shield" className="h-4 w-4" />
          </span>
          <h1 className="font-display text-2xl font-bold text-slate-900">Khu quản trị</h1>
        </div>
        <p className="mt-1 text-sm text-slate-500">Quản lý hệ thống phỏng vấn thử bằng AI</p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                isActive
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
              }`
            }
          >
            <Icon name={tab.icon} className="h-4 w-4" />
            {tab.label}
          </NavLink>
        ))}
      </div>

      {children}
    </div>
  );
}
