import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, BrandMark } from '../components/ui.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(fullName, email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng ký thất bại.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="mb-6 text-center lg:text-left">
        <BrandMark className="mx-auto mb-4 h-12 w-12 lg:hidden" iconClassName="h-6 w-6" />
        <h1 className="font-display text-2xl font-bold text-slate-900">Tạo tài khoản</h1>
        <p className="mt-1.5 text-sm text-slate-500">Đăng ký để bắt đầu luyện phỏng vấn với AI</p>
      </div>
      <form onSubmit={handleSubmit} className="card space-y-4">
        {error && <Alert>{error}</Alert>}
        <div>
          <label className="label" htmlFor="reg-fullname">Họ và tên</label>
          <input
            id="reg-fullname"
            className="input"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nguyễn Văn A"
            disabled={loading}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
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
          <label className="label" htmlFor="reg-password">Mật khẩu</label>
          <input
            id="reg-password"
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Ít nhất 6 ký tự"
            disabled={loading}
            required
          />
        </div>
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? 'Đang tạo tài khoản…' : 'Đăng ký'}
        </button>
        <p className="text-center text-sm text-slate-500">
          Đã có tài khoản?{' '}
          <Link to="/dang-nhap" className="font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            Đăng nhập
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
