import { useEffect, useRef, useState } from 'react';
import { IconUpload, IconX } from '@tabler/icons-react';
import { api } from '../api.js';
import { useToast } from './Toast.jsx';
import { Spinner } from './ui.jsx';
import DatePicker from './DatePicker.jsx';
import { jalaliToday, fmtJalali } from '../lib/format.js';

export default function PersonForm({ initial, onDone, onCancel }) {
  const { toast } = useToast();
  const today = jalaliToday();
  const [categories, setCategories] = useState([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    full_name: initial?.full_name || '',
    gender: initial?.gender || 'male',
    category_id: initial?.category_id || '',
    birth: initial
      ? { year: initial.birth_year_jalali, month: initial.birth_month_jalali, day: initial.birth_day_jalali }
      : { year: today.jy, month: today.jm, day: today.jd },
    phone: initial?.phone || '',
    description: initial?.description || '',
    status: initial?.status || 'active',
    profile_image: initial?.profile_image || '',
  });

  useEffect(() => {
    api('/categories').then((d) => setCategories(d.categories)).catch(() => {});
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast('فقط تصاویر PNG، JPEG یا WebP مجاز هستند', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast('حجم تصویر نباید بیشتر از ۲ مگابایت باشد', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set('profile_image', reader.result);
    reader.readAsDataURL(file);
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.full_name.trim()) { toast('نام و نام خانوادگی الزامی است', 'error'); return; }
    if (!form.category_id) { toast('دسته‌بندی الزامی است', 'error'); return; }
    setBusy(true);
    try {
      const body = {
        full_name: form.full_name,
        gender: form.gender,
        category_id: Number(form.category_id),
        birth: { year: form.birth.year, month: form.birth.month, day: form.birth.day },
        phone: form.phone,
        description: form.description,
        status: form.status,
        profile_image: form.profile_image,
      };
      const res = initial
        ? await api(`/people/${initial.id}`, { method: 'PUT', body })
        : await api('/people', { method: 'POST', body });
      if (res.duplicates && res.duplicates.length) {
        toast('هشدار: شماره موبایل تکراری است', 'error');
      } else {
        toast(initial ? 'فرد ویرایش شد' : 'فرد با موفقیت ثبت شد', 'success');
      }
      onDone?.(res.person);
    } catch (err) {
      toast(err.message || 'خطا در ذخیره', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label className="label required">نام و نام خانوادگی</label>
        <input className="input" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} placeholder="مثلاً علی رضایی" />
      </div>

      <div className="form-row">
        <div className="field">
          <label className="label required">جنسیت</label>
          <select className="select" value={form.gender} onChange={(e) => set('gender', e.target.value)}>
            <option value="male">مرد</option>
            <option value="female">زن</option>
          </select>
        </div>
        <div className="field">
          <label className="label required">دسته‌بندی</label>
          <select className="select" value={form.category_id} onChange={(e) => set('category_id', e.target.value)}>
            <option value="">انتخاب کنید…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      <div className="field">
        <label className="label required">تاریخ تولد (شمسی)</label>
        <div className="flex items-center gap-12">
          <DatePicker value={form.birth} onChange={(b) => set('birth', b)} />
        </div>
        <div className="dim text-sm" style={{ marginTop: 6 }}>
          {form.birth ? `تاریخ انتخاب‌شده: ${fmtJalali(form.birth.year, form.birth.month, form.birth.day)}` : ''}
        </div>
      </div>

      <div className="form-row">
        <div className="field">
          <label className="label">موبایل</label>
          <input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} dir="ltr" placeholder="0912…" />
        </div>
        <div className="field">
          <label className="label">وضعیت</label>
          <select className="select" value={form.status} onChange={(e) => set('status', e.target.value)}>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
          </select>
        </div>
      </div>

      <div className="field">
        <label className="label">توضیحات</label>
        <textarea className="textarea" value={form.description} onChange={(e) => set('description', e.target.value)} />
      </div>

      <div className="field">
        <label className="label">تصویر پروفایل</label>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }} onChange={onFile} />
        {form.profile_image ? (
          <div className="flex items-center gap-12">
            <img src={form.profile_image} alt="" style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'cover' }} />
            <button type="button" className="btn btn-outline btn-sm" onClick={() => set('profile_image', '')}>
              <IconX size={15} /> حذف تصویر
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-outline" onClick={() => fileRef.current?.click()}>
            <IconUpload size={17} /> انتخاب تصویر
          </button>
        )}
      </div>

      <div className="flex gap-12" style={{ marginTop: 8 }}>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy && <Spinner />} {initial ? 'ذخیره تغییرات' : 'ثبت فرد'}
        </button>
        {onCancel && <button type="button" className="btn btn-outline" onClick={onCancel}>انصراف</button>}
      </div>
    </form>
  );
}
