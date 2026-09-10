import { useState } from 'react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, Icon } from '../components/ui.jsx';

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [nameMsg, setNameMsg] = useState(null);
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passMsg, setPassMsg] = useState(null);
  const [savingPass, setSavingPass] = useState(false);

  const isAdmin = user?.role === 'admin';

  async function handleSaveName(e) {
    e.preventDefault();
    setNameMsg(null);
    if (!fullName.trim()) {
      setNameMsg({ tone: 'error', text: 'Họ tên không được để trống.' });
      return;
    }
    setSavingName(true);
    try {
      const res = await api.put('/auth/profile', { fullName: fullName.trim() });
      updateUser(res.data.user);
      setNameMsg({ tone: 'success', text: 'Đã cập nhật họ tên.' });
    } catch (err) {
      setNameMsg({ tone: 'error', text: err.response?.data?.message || 'Không cập nhật được họ tên.' });
    } finally {
      setSavingName(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPassMsg(null);
    if (newPassword !== confirmPassword) {
      setPassMsg({ tone: 'error', text: 'Xác nhận mật khẩu mới không khớp.' });
      return;
    }
    setSavingPass(true);
    try {
      const res = await api.put('/auth/password', { currentPassword, newPassword });
      setPassMsg({ tone: 'success', text: res.data.message || 'Đổi mật khẩu thành công.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPassMsg({ tone: 'error', text: err.response?.data?.message || 'Không đổi được mật khẩu.' });
    } finally {
      setSavingPass(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Hồ sơ cá nhân</h1>
        <p className="mt-1 text-sm text-slate-500">Quản lý thông tin tài khoản và bảo mật</p>
      </div>

      <div className="card space-y-5">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-50 font-display text-xl font-bold text-brand-700">
            {(user?.fullName || '?').trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold text-slate-900">{user?.fullName}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <span className="truncate">{user?.email}</span>
              <span className={`badge ${isAdmin ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-600'}`}>
                <Icon name={isAdmin ? 'shield' : 'user'} className="h-3 w-3" />
                {isAdmin ? 'Quản trị viên' : 'Ứng viên'}
              </span>
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
              <Icon name="calendar" className="h-3.5 w-3.5" />
              Tham gia ngày {fmtDate(user?.createdAt)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="space-y-4">
          <h2 className="font-display font-semibold text-slate-900">Thông tin cá nhân</h2>
          {nameMsg && <Alert tone={nameMsg.tone}>{nameMsg.text}</Alert>}
          <div>
            <label className="label" htmlFor="profile-fullname">Họ và tên</label>
            <input
              id="profile-fullname"
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn A"
            />
          </div>
          <div>
            <label className="label" htmlFor="profile-email">Email</label>
            <input id="profile-email" className="input" value={user?.email || ''} disabled />
          </div>
          <button type="submit" disabled={savingName} className="btn-primary">
            {savingName ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </form>
      </div>

      <form onSubmit={handleChangePassword} className="card space-y-4">
        <h2 className="font-display font-semibold text-slate-900">Đổi mật khẩu</h2>
        {passMsg && <Alert tone={passMsg.tone}>{passMsg.text}</Alert>}
        <div>
          <label className="label" htmlFor="current-password">Mật khẩu hiện tại</label>
          <input
            id="current-password"
            type="password"
            className="input"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="new-password">Mật khẩu mới</label>
            <input
              id="new-password"
              type="password"
              className="input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Ít nhất 6 ký tự"
            />
          </div>
          <div>
            <label className="label" htmlFor="confirm-password">Xác nhận mật khẩu mới</label>
            <input
              id="confirm-password"
              type="password"
              className="input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={savingPass || !currentPassword || !newPassword || !confirmPassword}
          className="btn-primary"
        >
          {savingPass ? 'Đang đổi…' : 'Đổi mật khẩu'}
        </button>
      </form>
    </div>
  );
}
