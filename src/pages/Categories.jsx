import { useEffect, useState } from 'react';
import { IconPlus, IconPencil, IconTrash, IconSearch, IconCategory } from '@tabler/icons-react';
import { api } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { LoadingCenter, EmptyState, Modal, Badge, ConfirmDialog } from '../components/ui.jsx';
import { categoryIcon, ICON_OPTIONS } from '../lib/categoryIcons.js';
import { faNum } from '../lib/format.js';

function CategoryForm({ initial, categories, onDone, onCancel }) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: initial?.name || '',
    color: initial?.color || '#E31B32',
    icon: initial?.icon || 'users',
    is_active: initial ? !!initial.is_active : true,
  });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const PreviewIcon = categoryIcon(form.icon);

  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim()) { toast('نام دسته‌بندی الزامی است', 'error'); return; }
    setBusy(true);
    try {
      if (initial) await api(`/categories/${initial.id}`, { method: 'PUT', body: form });
      else await api('/categories', { method: 'POST', body: form });
      toast(initial ? 'دسته‌بندی ویرایش شد' : 'دسته‌بندی ایجاد شد', 'success');
      onDone();
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label className="label required">نام دسته‌بندی</label>
        <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} />
      </div>
      <div className="form-row">
        <div className="field">
          <label className="label">رنگ</label>
          <div className="flex items-center gap-8">
            <input type="color" className="color-input" value={form.color} onChange={(e) => set('color', e.target.value)} />
            <span className="muted text-sm" dir="ltr">{form.color}</span>
          </div>
        </div>
        <div className="field">
          <label className="label">آیکون</label>
          <select className="select" value={form.icon} onChange={(e) => set('icon', e.target.value)}>
            {ICON_OPTIONS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <label className="flex items-center gap-8" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} />
          فعال
        </label>
      </div>
      <div className="field">
        <span className="dim text-sm">پیش‌نمایش:</span>
        <div className="flex items-center gap-8" style={{ marginTop: 6 }}>
          <span className="category-preview" style={{ background: form.color }}><PreviewIcon size={18} /></span>
          <span style={{ fontWeight: 600 }}>{form.name || 'نام'}</span>
        </div>
      </div>
      <div className="flex gap-12">
        <button className="btn btn-primary" type="submit" disabled={busy}>{initial ? 'ذخیره' : 'ایجاد'}</button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>انصراف</button>
      </div>
    </form>
  );
}

export default function Categories() {
  const { toast } = useToast();
  const [categories, setCategories] = useState(null);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [deleting, setDeleting] = useState(null); // category being deleted
  const [reassignTo, setReassignTo] = useState('');

  const load = () => api('/categories').then((d) => setCategories(d.categories)).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, []);

  async function doDelete() {
    if (!deleting) return;
    try {
      const q = reassignTo ? `?reassignTo=${reassignTo}` : '';
      await api(`/categories/${deleting.id}${q}`, { method: 'DELETE' });
      toast('دسته‌بندی حذف شد', 'success');
      setDeleting(null); setReassignTo('');
      load();
    } catch (e) {
      toast(e.message, 'error');
      setDeleting(null); setReassignTo('');
    }
  }

  if (!categories) return <LoadingCenter />;
  const list = search ? categories.filter((c) => c.name.includes(search)) : categories;

  return (
    <div>
      <div className="toolbar">
        <div className="search-box">
          <IconSearch size={17} />
          <input className="input" placeholder="جستجوی دسته‌بندی…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="spacer" />
        <button className="btn btn-primary" onClick={() => setAddOpen(true)}><IconPlus size={18} /> دسته‌بندی جدید</button>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <EmptyState icon={IconCategory} title="دسته‌بندی‌ای یافت نشد" />
        </div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {list.map((c) => {
            const Icon = categoryIcon(c.icon);
            return (
              <div key={c.id} className="card category-card">
                <div className="flex items-center gap-12">
                  <span className="category-preview" style={{ background: c.color }}><Icon size={20} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>{c.name}</div>
                    <div className="dim text-sm">{faNum(c.people_count)} نفر</div>
                  </div>
                  <Badge color={c.is_active ? 'green' : 'gray'}>{c.is_active ? 'فعال' : 'غیرفعال'}</Badge>
                </div>
                <div className="flex gap-8" style={{ marginTop: 14 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => setEdit(c)}><IconPencil size={15} /> ویرایش</button>
                  <button className="btn btn-danger btn-sm" onClick={() => { setDeleting(c); setReassignTo(''); }}><IconTrash size={15} /> حذف</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="دسته‌بندی جدید">
        <CategoryForm categories={categories} onDone={() => { setAddOpen(false); load(); }} onCancel={() => setAddOpen(false)} />
      </Modal>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="ویرایش دسته‌بندی">
        {edit && <CategoryForm initial={edit} categories={categories} onDone={() => { setEdit(null); load(); }} onCancel={() => setEdit(null)} />}
      </Modal>

      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="حذف دسته‌بندی"
        footer={
          <>
            <button className="btn btn-danger" onClick={doDelete}>حذف</button>
            <button className="btn btn-outline" onClick={() => setDeleting(null)}>انصراف</button>
          </>
        }
      >
        {deleting && deleting.people_count > 0 ? (
          <div>
            <p className="muted" style={{ marginTop: 0 }}>
              این دسته‌بندی دارای {faNum(deleting.people_count)} نفر است. ابتدا آن‌ها را به دسته دیگری منتقل کنید:
            </p>
            <div className="field">
              <select className="select" value={reassignTo} onChange={(e) => setReassignTo(e.target.value)}>
                <option value="">انتخاب دسته مقصد…</option>
                {categories.filter((c) => c.id !== deleting.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>آیا از حذف «{deleting?.name}» مطمئن هستید؟</p>
        )}
      </Modal>
    </div>
  );
}
