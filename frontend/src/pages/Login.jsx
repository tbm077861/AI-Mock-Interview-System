import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, BrandMark } from '../components/ui.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="mb-6 text-center lg:text-left">
        <BrandMark className="mx-auto mb-4 h-12 w-12 lg:hidden" iconClassName="h-6 w-6" />
        <h1 className="font-display text-2xl font-bold text-slate-900">Chào mừng trở lại</h1>
        <p className="mt-1.5 text-sm text-slate-500">Đăng nhập để tiếp tục luyện phỏng vấn cùng AI</p>
      </div>
      <form onSubmit={handleSubmit} className="card space-y-4">
        {error && <Alert>{error}</Alert>}
        <div>
          <label className="label" htmlFor="login-email">Email</label>
          <input
            id="login-email"
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@example.com"
            disabled={loading}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="login-password">Mật khẩu</label>
          <input
            id="login-password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••"
            disabled={loading}
            required
          />
        </div>
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
        <p className="text-center text-sm text-slate-500">
          Chưa có tài khoản?{' '}
          <Link to="/dang-ky" className="font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            Đăng ký
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
