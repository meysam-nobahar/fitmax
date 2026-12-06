import { useEffect, useMemo, useState } from 'react';
import {
  IconSearch, IconPlus, IconFileDownload, IconEye, IconPencil, IconArchive,
  IconRotateClockwise, IconTrash, IconUsers, IconChevronRight, IconChevronLeft,
  IconAdjustmentsHorizontal, IconPhone, IconCake,
} from '@tabler/icons-react';
import { api, download } from '../api.js';
import { navigate } from '../lib/router.js';
import { useToast } from '../components/Toast.jsx';
import { LoadingCenter, EmptyState, Modal, Badge, ConfirmDialog } from '../components/ui.jsx';
import PersonForm from '../components/PersonForm.jsx';
import { faNum, genderFa, statusFa, MONTHS } from '../lib/format.js';

export default function People() {
  const { toast } = useToast();
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [gender, setGender] = useState('');
  const [status, setStatus] = useState('');
  const [birthdayMonth, setBirthdayMonth] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [sort, setSort] = useState('created_desc');
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [selected, setSelected] = useState(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [editPerson, setEditPerson] = useState(null);
  const [confirm, setConfirm] = useState(null); // {action, person}

  const activeFilters = [category, gender, status, birthdayMonth].filter(Boolean).length + (includeArchived ? 1 : 0);

  useEffect(() => { api('/categories').then((d) => setCategories(d.categories)).catch(() => {}); }, []);

  // Mobile header button and floating action both open the add form here.
  useEffect(() => {
    const openAdd = () => setAddOpen(true);
    window.addEventListener('fitmax:add-person', openAdd);
    let pending = false;
    try {
      pending = sessionStorage.getItem('fitmax:add-person') === '1';
      if (pending) sessionStorage.removeItem('fitmax:add-person');
    } catch { /* private mode */ }
    if (pending) setAddOpen(true);
    return () => window.removeEventListener('fitmax:add-person', openAdd);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (query) p.set('search', query);
    if (category) p.set('category', category);
    if (gender) p.set('gender', gender);
    if (status) p.set('status', status);
    if (birthdayMonth) p.set('birthdayMonth', birthdayMonth);
    if (includeArchived) p.set('includeArchived', '1');
    p.set('sort', sort);
    p.set('page', String(page));
    p.set('perPage', '25');
    return p.toString();
  }, [query, category, gender, status, birthdayMonth, includeArchived, sort, page]);

  const load = () => {
    setLoading(true);
    api(`/people?${qs}`).then((d) => { setData(d); setLoading(false); }).catch((e) => { toast(e.message, 'error'); setLoading(false); });
  };
  useEffect(load, [qs]);

  useEffect(() => { setSelected(new Set()); }, [data]);

  function toggleSelect(id) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }
  function toggleAll() {
    if (!data) return;
    setSelected((s) => {
      if (s.size === data.people.length) return new Set();
      return new Set(data.people.map((p) => p.id));
    });
  }

  async function bulk(action) {
    if (selected.size === 0) return;
    try {
      await api('/people/bulk', { method: 'POST', body: { action, ids: [...selected] } });
      toast('عملیات انجام شد', 'success');
      setSelected(new Set());
      load();
    } catch (e) { toast(e.message, 'error'); }
  }

  function exportPeople(format) {
    const p = new URLSearchParams(qs);
    p.delete('page'); p.delete('perPage');
    if (selected.size > 0) p.set('ids', [...selected].join(','));
    download(`/reports/people?format=${format}&${p.toString()}`);
  }

  async function doArchive(p) {
    try {
      await api(`/people/${p.id}/archive`, { method: 'POST' });
      toast('فرد بایگانی شد', 'success');
      load();
    } catch (e) { toast(e.message, 'error'); }
  }
  async function doRestore(p) {
    try {
      await api(`/people/${p.id}/restore`, { method: 'POST' });
      toast('فرد بازیابی شد', 'success');
      load();
    } catch (e) { toast(e.message, 'error'); }
  }
  async function doDelete(p) {
    try {
      await api(`/people/${p.id}`, { method: 'DELETE' });
      toast('فرد حذف شد', 'success');
      load();
    } catch (e) { toast(e.message, 'error'); }
  }

  const filters = (
    <div className={`people-filters${filtersOpen ? ' open' : ''}`}>
      <select className="select" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
        <option value="">همه دسته‌ها</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select className="select" value={gender} onChange={(e) => { setGender(e.target.value); setPage(1); }}>
        <option value="">همه جنسیت‌ها</option>
        <option value="male">مرد</option>
        <option value="female">زن</option>
      </select>
      <select className="select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
        <option value="">همه وضعیت‌ها</option>
        <option value="active">فعال</option>
        <option value="inactive">غیرفعال</option>
      </select>
      <select className="select" value={birthdayMonth} onChange={(e) => { setBirthdayMonth(e.target.value); setPage(1); }}>
        <option value="">همه ماه‌های تولد</option>
        {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
      </select>
      <select className="select" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
        <option value="created_desc">جدیدترین</option>
        <option value="created_asc">قدیمی‌ترین</option>
        <option value="name_asc">نام (الف تا ی)</option>
        <option value="name_desc">نام (ی تا الف)</option>
      </select>
      <label className="flex items-center gap-8 text-sm muted filter-archived" style={{ cursor: 'pointer' }}>
        <input type="checkbox" checked={includeArchived} onChange={(e) => { setIncludeArchived(e.target.checked); setPage(1); }} />
        نمایش بایگانی‌شده
      </label>
      <div className="filters-close-row">
        <button className="btn btn-outline btn-sm w-full" onClick={() => setFiltersOpen(false)}>بستن فیلترها</button>
      </div>
    </div>
  );

  return (
    <div className="people-page">
      <section className="people-header">
        <div>
          <div className="eyebrow"><span /> People hub</div>
          <h2>افراد و رابطه‌ها</h2>
          <p>جست‌وجو، دسته‌بندی و مدیریت سریع اعضای اکوسیستم FITMAX.</p>
        </div>
        <div className="people-summary">
          <div><b>{faNum(data?.total || 0)}</b><span>فرد در فضای کار</span></div>
          <div><b>{faNum(categories.length)}</b><span>دسته فعال</span></div>
        </div>
      </section>

      <div className="people-tools">
        <div className="toolbar people-toolbar">
          <div className="search-box">
            <IconSearch size={17} />
            <input className="input" placeholder="جستجو نام یا موبایل…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button
            className={`btn btn-outline filter-toggle${filtersOpen ? ' is-open' : ''}`}
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
          >
            <IconAdjustmentsHorizontal size={17} /> فیلترها
            {activeFilters > 0 && <span className="filter-count">{faNum(activeFilters)}</span>}
          </button>
          {filters}
          <div className="spacer" />
          <button className="btn btn-outline hide-on-mobile" onClick={() => exportPeople('csv')}><IconFileDownload size={17} /> CSV</button>
          <button className="btn btn-outline hide-on-mobile" onClick={() => exportPeople('xlsx')}><IconFileDownload size={17} /> Excel</button>
          <button className="btn btn-primary hide-on-mobile" onClick={() => setAddOpen(true)}><IconPlus size={18} /> افزودن فرد</button>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="bulk-bar">
          <span>{faNum(selected.size)} انتخاب شده</span>
          <button className="btn btn-sm btn-outline" onClick={() => bulk('archive')}>بایگانی</button>
          <button className="btn btn-sm btn-outline" onClick={() => bulk('restore')}>بازیابی</button>
          <button className="btn btn-sm btn-outline" onClick={() => bulk('activate')}>فعال</button>
          <button className="btn btn-sm btn-outline" onClick={() => bulk('deactivate')}>غیرفعال</button>
          <button className="btn btn-sm btn-outline" onClick={() => exportPeople('csv')}>خروجی انتخاب‌شده</button>
          <button className="btn btn-sm btn-danger" onClick={() => bulk('delete')}>حذف</button>
        </div>
      )}

      {loading && !data ? (
        <LoadingCenter />
      ) : !data || data.people.length === 0 ? (
        <div className="card">
          <EmptyState icon={IconUsers} title="فردی یافت نشد" hint="برای شروع، فردی اضافه کنید">
            <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => setAddOpen(true)}>
              <IconPlus size={17} /> افزودن فرد
            </button>
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Desktop: dense table */}
          <div className="table-wrap people-table-wrap desktop-only">
            <table className="table people-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>
                    <input type="checkbox" checked={data.people.length > 0 && selected.size === data.people.length} onChange={toggleAll} />
                  </th>
                  <th>نام</th>
                  <th>دسته‌بندی</th>
                  <th>جنسیت</th>
                  <th>تاریخ تولد</th>
                  <th>سن</th>
                  <th>موبایل</th>
                  <th>وضعیت</th>
                  <th style={{ width: 120 }}>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {data.people.map((p) => (
                  <tr key={p.id}>
                    <td><input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelect(p.id)} /></td>
                    <td>
                      <div className="flex items-center gap-12">
                        <div className="avatar-sm" style={{ background: p.category_color ? `${p.category_color}22` : undefined, color: p.category_color || undefined }}>
                          {p.full_name[0]}
                        </div>
                        <div>
                          <span style={{ fontWeight: 700 }}>{p.full_name}</span>
                          <small className="person-meta">{p.phone ? 'دارای شماره تماس' : 'بدون شماره تماس'}</small>
                        </div>
                      </div>
                    </td>
                    <td><Badge color="gray"><span className="swatch" style={{ background: p.category_color || '#71717a' }} />{p.category_name || '—'}</Badge></td>
                    <td>{genderFa(p.gender)}</td>
                    <td dir="ltr" style={{ textAlign: 'right' }}>{p.birthday_jalali}</td>
                    <td>{faNum(p.age)}</td>
                    <td dir="ltr" style={{ textAlign: 'right' }}>{p.phone || '—'}</td>
                    <td>{p.is_archived
                      ? <Badge color="yellow">بایگانی</Badge>
                      : <Badge color={p.status === 'active' ? 'green' : 'gray'}>{statusFa(p.status)}</Badge>}
                    </td>
                    <td>
                      <div className="flex gap-8">
                        <button className="icon-btn" title="مشاهده" onClick={() => navigate(`/people/${p.id}`)}><IconEye size={17} /></button>
                        <button className="icon-btn" title="ویرایش" onClick={() => setEditPerson(p)}><IconPencil size={17} /></button>
                        {p.is_archived ? (
                          <button className="icon-btn" title="بازیابی" onClick={() => setConfirm({ action: 'restore', person: p })}><IconRotateClockwise size={17} /></button>
                        ) : (
                          <button className="icon-btn" title="بایگانی" onClick={() => setConfirm({ action: 'archive', person: p })}><IconArchive size={17} /></button>
                        )}
                        <button className="icon-btn" title="حذف" onClick={() => setConfirm({ action: 'delete', person: p })}><IconTrash size={17} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: app-style person cards */}
          <div className="people-cards mobile-only">
            {data.people.map((p) => (
              <article
                key={p.id}
                className={`person-card${p.is_archived ? ' archived' : ''}`}
                onClick={() => navigate(`/people/${p.id}`)}
              >
                <div className="person-card-avatar" style={{ background: p.category_color ? `${p.category_color}20` : undefined, color: p.category_color || '#ff9aad' }}>
                  {p.profile_image
                    ? <img src={p.profile_image} alt="" />
                    : (p.full_name?.[0] || '?')}
                </div>
                <div className="person-card-main">
                  <div className="person-card-top">
                    <span className="person-card-name">{p.full_name}</span>
                    {p.is_archived
                      ? <Badge color="yellow">بایگانی</Badge>
                      : <span className={`status-pill ${p.status === 'active' ? 'on' : 'off'}`}>{statusFa(p.status)}</span>}
                  </div>
                  <div className="person-card-meta">
                    {p.category_name && (
                      <span><span className="swatch" style={{ background: p.category_color || '#71717a' }} />{p.category_name}</span>
                    )}
                    {p.birthday_jalali && <span><IconCake size={12} />{p.birthday_jalali}</span>}
                    {p.age != null && <span>{faNum(p.age)} ساله</span>}
                  </div>
                </div>
                <div className="person-card-actions">
                  {p.phone && (
                    <a
                      className="icon-btn card-call"
                      href={`tel:${p.phone}`}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`تماس با ${p.full_name}`}
                    >
                      <IconPhone size={17} />
                    </a>
                  )}
                  <IconChevronLeft size={18} className="person-card-chevron" />
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {data && data.pages > 1 && (
        <div className="pagination">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><IconChevronRight size={16} /></button>
          <span className="muted text-sm">صفحه {faNum(page)} از {faNum(data.pages)} · {faNum(data.total)} نفر</span>
          <button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}><IconChevronLeft size={16} /></button>
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="افزودن فرد" wide>
        <PersonForm onDone={() => { setAddOpen(false); load(); }} onCancel={() => setAddOpen(false)} />
      </Modal>

      <Modal open={!!editPerson} onClose={() => setEditPerson(null)} title="ویرایش فرد" wide>
        {editPerson && <PersonForm initial={editPerson} onDone={() => { setEditPerson(null); load(); }} onCancel={() => setEditPerson(null)} />}
      </Modal>

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.action === 'delete' ? 'حذف دائمی' : confirm?.action === 'restore' ? 'بازیابی' : 'بایگانی'}
        message={confirm ? (confirm.action === 'delete'
          ? `آیا از حذف دائمی «${confirm.person.full_name}» مطمئن هستید؟ این عمل بازگشت‌پذیر نیست.`
          : `آیا «${confirm.person.full_name}» ${confirm.action === 'restore' ? 'بازیابی' : 'بایگانی'} شود؟`) : ''}
        danger={confirm?.action === 'delete'}
        confirmLabel={confirm?.action === 'delete' ? 'حذف دائمی' : confirm?.action === 'restore' ? 'بازیابی' : 'بایگانی'}
        onConfirm={() => {
          const { action, person } = confirm;
          setConfirm(null);
          if (action === 'archive') doArchive(person);
          else if (action === 'restore') doRestore(person);
          else if (action === 'delete') doDelete(person);
        }}
      />
    </div>
  );
}
