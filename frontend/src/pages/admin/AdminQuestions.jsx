import { useCallback, useEffect, useState } from 'react';
import api from '../../api/client.js';
import { Spinner, Alert, Icon, Modal, EmptyState } from '../../components/ui.jsx';

const emptyForm = { position: '', level: '', type: '', language: 'vi', content: '' };

function LanguageBadge({ language }) {
  if (language === 'en') {
    return <span className="badge bg-brand-50 text-brand-700">EN</span>;
  }
  return <span className="badge bg-slate-100 text-slate-600">VI</span>;
}

function FilterSelect({ label, value, onChange, options, allLabel }) {
  return (
    <div>
      <label className="label">{label}</label>
      <select className="input py-2" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value ?? o} value={o.value ?? o}>
            {o.label ?? o}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function AdminQuestions() {
  const [meta, setMeta] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filters, setFilters] = useState({ position: '', level: '', type: '', language: '', isActive: '' });
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/meta').then((res) => setMeta(res.data));
  }, []);

  const load = useCallback(() => {
    const params = { page, pageSize: 10 };
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== '') params[k] = v;
    });
    api
      .get('/admin/questions', { params })
      .then((res) => setData(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Không tải được ngân hàng câu hỏi.'));
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  function setFilter(key, value) {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyForm,
      position: meta?.positions[0] || '',
      level: meta?.levels[0] || '',
      type: meta?.types[0] || '',
    });
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(q) {
    setEditing(q);
    setForm({ position: q.position, level: q.level, type: q.type, language: q.language, content: q.content });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.content.trim()) {
      setFormError('Nội dung câu hỏi không được để trống.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        await api.put(`/admin/questions/${editing.id}`, { ...form, content: form.content.trim() });
        setNotice('Đã cập nhật câu hỏi.');
      } else {
        await api.post('/admin/questions', { ...form, content: form.content.trim() });
        setNotice('Đã thêm câu hỏi mới vào ngân hàng.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Không lưu được câu hỏi.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(q) {
    try {
      await api.put(`/admin/questions/${q.id}`, { isActive: !q.isActive });
      setNotice(q.isActive ? 'Đã ẩn câu hỏi.' : 'Đã hiển thị lại câu hỏi.');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không đổi được trạng thái câu hỏi.');
    }
  }

  async function handleDelete(q) {
    if (!window.confirm('Xóa (ẩn) câu hỏi này khỏi ngân hàng?')) return;
    try {
      await api.delete(`/admin/questions/${q.id}`);
      setNotice('Đã xóa mềm câu hỏi khỏi ngân hàng.');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không xóa được câu hỏi.');
    }
  }

  if (error && !data) return <Alert>{error}</Alert>;
  if (!data || !meta) return <Spinner label="Đang tải ngân hàng câu hỏi…" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Tổng cộng <span className="font-semibold text-slate-800">{data.total}</span> câu hỏi trong ngân hàng
        </p>
        <button onClick={openCreate} className="btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          Thêm câu hỏi
        </button>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className="card grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-5">
        <FilterSelect label="Vị trí" value={filters.position} onChange={(v) => setFilter('position', v)} options={meta.positions} allLabel="Tất cả vị trí" />
        <FilterSelect label="Cấp độ" value={filters.level} onChange={(v) => setFilter('level', v)} options={meta.levels} allLabel="Tất cả cấp độ" />
        <FilterSelect label="Hình thức" value={filters.type} onChange={(v) => setFilter('type', v)} options={meta.types} allLabel="Tất cả hình thức" />
        <FilterSelect
          label="Ngôn ngữ"
          value={filters.language}
          onChange={(v) => setFilter('language', v)}
          options={[{ value: 'vi', label: 'Tiếng Việt' }, { value: 'en', label: 'Tiếng Anh' }]}
          allLabel="Tất cả ngôn ngữ"
        />
        <FilterSelect
          label="Trạng thái"
          value={filters.isActive}
          onChange={(v) => setFilter('isActive', v)}
          options={[{ value: 'true', label: 'Đang hiển thị' }, { value: 'false', label: 'Đã ẩn' }]}
          allLabel="Tất cả trạng thái"
        />
      </div>

      {data.items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="fileText"
            title="Không có câu hỏi nào khớp bộ lọc"
            description="Thử đổi bộ lọc hoặc thêm câu hỏi mới vào ngân hàng."
          />
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3.5">Nội dung câu hỏi</th>
                <th className="px-4 py-3.5">Vị trí</th>
                <th className="px-4 py-3.5">Cấp độ</th>
                <th className="px-4 py-3.5">Hình thức</th>
                <th className="px-4 py-3.5">Ngôn ngữ</th>
                <th className="px-4 py-3.5">Trạng thái</th>
                <th className="px-4 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((q) => (
                <tr key={q.id} className={`border-b border-slate-100 last:border-0 ${q.isActive ? '' : 'bg-slate-50/70'}`}>
                  <td className="max-w-[320px] px-4 py-3">
                    <p className={`line-clamp-2 ${q.isActive ? 'text-slate-800' : 'text-slate-400'}`}>{q.content}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{q.position}</td>
                  <td className="px-4 py-3 text-slate-600">{q.level}</td>
                  <td className="px-4 py-3 text-slate-600">{q.type}</td>
                  <td className="px-4 py-3">
                    <LanguageBadge language={q.language} />
                  </td>
                  <td className="px-4 py-3">
                    {q.isActive ? (
                      <span className="badge bg-emerald-50 text-emerald-700">Hiển thị</span>
                    ) : (
                      <span className="badge bg-slate-100 text-slate-500">Đã ẩn</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openEdit(q)}
                        className="btn-ghost px-2 py-2"
                        title="Sửa câu hỏi"
                      >
                        <Icon name="pencil" className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => toggleActive(q)}
                        className="btn-ghost px-2 py-2"
                        title={q.isActive ? 'Ẩn câu hỏi' : 'Hiển thị câu hỏi'}
                      >
                        <Icon name={q.isActive ? 'eyeOff' : 'eye'} className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(q)}
                        className="btn-ghost px-2 py-2 text-red-500 hover:bg-red-50 hover:text-red-600"
                        title="Xóa mềm câu hỏi"
                      >
                        <Icon name="trash" className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Trang {data.page}/{data.totalPages}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={data.page <= 1}
              className="btn-outline px-3 py-2"
            >
              <Icon name="chevronLeft" className="h-4 w-4" />
              Trước
            </button>
            <button
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              disabled={data.page >= data.totalPages}
              className="btn-outline px-3 py-2"
            >
              Sau
              <Icon name="chevronRight" className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Sửa câu hỏi' : 'Thêm câu hỏi mới'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <Alert>{formError}</Alert>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Vị trí</label>
              <select className="input py-2" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })}>
                {meta.positions.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Cấp độ</label>
              <select className="input py-2" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                {meta.levels.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Hình thức</label>
              <select className="input py-2" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {meta.types.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Ngôn ngữ</label>
              <select className="input py-2" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                <option value="vi">Tiếng Việt</option>
                <option value="en">Tiếng Anh</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="question-content">Nội dung câu hỏi</label>
            <textarea
              id="question-content"
              className="input min-h-[110px] resize-y"
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Nhập nội dung câu hỏi phỏng vấn…"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost">
              Hủy
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Đang lưu…' : editing ? 'Cập nhật' : 'Thêm câu hỏi'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
