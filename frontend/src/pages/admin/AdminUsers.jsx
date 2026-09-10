import { useEffect, useState } from 'react';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Spinner, Alert, Icon } from '../../components/ui.jsx';

function fmtDate(d) {
  return new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  function load() {
    api
      .get('/admin/users')
      .then((res) => setUsers(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Không tải được danh sách người dùng.'));
  }

  useEffect(load, []);

  async function handleDelete(u) {
    if (!window.confirm(`Xóa người dùng “${u.fullName}” (${u.email})? Toàn bộ dữ liệu phỏng vấn của họ sẽ bị xóa.`)) {
      return;
    }
    setBusyId(u.id);
    setError('');
    try {
      await api.delete(`/admin/users/${u.id}`);
      setNotice(`Đã xóa người dùng ${u.email}.`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không xóa được người dùng.');
    } finally {
      setBusyId(null);
    }
  }

  if (error && !users) return <Alert>{error}</Alert>;
  if (!users) return <Spinner label="Đang tải danh sách người dùng…" />;

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">
        Tổng cộng <span className="font-semibold text-slate-800">{users.length}</span> người dùng
      </p>

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wider text-slate-400">
              <th className="px-4 py-3.5">Người dùng</th>
              <th className="px-4 py-3.5">Vai trò</th>
              <th className="px-4 py-3.5 text-right">Số buổi</th>
              <th className="px-4 py-3.5 text-right">Điểm TB</th>
              <th className="px-4 py-3.5">Ngày tham gia</th>
              <th className="px-4 py-3.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isSelf = u.id === me?.id;
              return (
                <tr key={u.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                        {(u.fullName || '?').trim().charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {u.fullName}
                          {isSelf && <span className="ml-1.5 text-xs font-normal text-slate-400">(bạn)</span>}
                        </p>
                        <p className="truncate text-xs text-slate-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {u.role === 'admin' ? (
                      <span className="badge bg-brand-50 text-brand-700">
                        <Icon name="shield" className="h-3 w-3" />
                        Quản trị
                      </span>
                    ) : (
                      <span className="badge bg-slate-100 text-slate-600">Ứng viên</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-800">{u.sessionCount}</td>
                  <td className="px-4 py-3 text-right font-medium text-slate-800">
                    {u.avgScore != null ? u.avgScore : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{fmtDate(u.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleDelete(u)}
                        disabled={isSelf || busyId === u.id}
                        className="btn-ghost px-2 py-2 text-red-500 hover:bg-red-50 hover:text-red-600 disabled:text-slate-300"
                        title={isSelf ? 'Không thể tự xóa tài khoản của mình' : 'Xóa người dùng'}
                      >
                        <Icon name="trash" className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
