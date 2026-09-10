import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandMark, Icon } from './ui.jsx';

const navItems = [
  { to: '/', label: 'Tổng quan', icon: 'dashboard', end: true },
  { to: '/phong-van/moi', label: 'Phỏng vấn mới', icon: 'plus' },
  { to: '/lich-su', label: 'Lịch sử', icon: 'history' },
  { to: '/review', label: 'Ôn tập', icon: 'bookmark' },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initial = (user?.fullName || '?').trim().charAt(0).toUpperCase();
  const items = user?.role === 'admin' ? [...navItems, { to: '/admin', label: 'Quản trị', icon: 'shield' }] : navItems;

  function handleLogout() {
    logout();
    navigate('/dang-nhap');
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            <BrandMark />
            <span className="hidden font-display text-base font-bold text-slate-900 lg:inline">
              Phỏng vấn thử bằng AI
            </span>
          </Link>

          <nav className="flex items-center gap-1">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon name={item.icon} className="h-4 w-4" />
                <span className="hidden sm:inline">{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/profile"
              title="Hồ sơ cá nhân"
              className="hidden items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 md:flex"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                {initial}
              </span>
              <span className="max-w-[140px] truncate text-sm font-medium text-slate-700">{user?.fullName}</span>
            </Link>
            <button onClick={handleLogout} className="btn-ghost px-3 py-2" title="Đăng xuất">
              <Icon name="logout" className="h-4 w-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-5">
        <p className="text-center text-xs text-slate-400">
          Phỏng vấn thử bằng AI — luyện tập hôm nay, tự tin ngày mai.
        </p>
      </footer>
    </div>
  );
}
