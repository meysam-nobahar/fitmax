import { useEffect, useState } from 'react';
import { IconHistory } from '@tabler/icons-react';
import { api } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { LoadingCenter, EmptyState } from '../components/ui.jsx';
import { faNum, fmtDateTime } from '../lib/format.js';

const ACTION_FA = {
  'auth.login': 'ورود',
  'auth.logout': 'خروج',
  'auth.login_failed': 'ورود ناموفق',
  'auth.change_password': 'تغییر رمز',
  'person.create': 'ایجاد فرد',
  'person.update': 'ویرایش فرد',
  'person.archive': 'بایگانی فرد',
  'person.restore': 'بازیابی فرد',
  'person.delete_permanent': 'حذف دائمی فرد',
  'category.create': 'ایجاد دسته‌بندی',
  'category.update': 'ویرایش دسته‌بندی',
  'category.delete': 'حذف دسته‌بندی',
  'occasion.create': 'ایجاد مناسبت',
  'occasion.update': 'ویرایش مناسبت',
  'occasion.delete': 'حذف مناسبت',
  'reminders.run': 'اجرای یادآوری‌ها',
  'reminder.retry': 'تلاش مجدد یادآوری',
  'telegram.settings_update': 'تنظیمات تلگرام',
  'telegram.test_connection': 'تست اتصال تلگرام',
  'telegram.test_message': 'پیام تست تلگرام',
  'settings.update': 'تغییر تنظیمات',
  'report.export_people': 'خروجی افراد',
  'report.export_birthdays': 'خروجی تولدها',
  'report.export_notifications': 'خروجی ارسال‌ها',
};

function actionFa(a) {
  if (ACTION_FA[a]) return ACTION_FA[a];
  if (a?.startsWith('person.bulk.')) return 'عملیات گروهی افراد';
  return a || '';
}

export default function Activity() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);

  useEffect(() => { api(`/activity?page=${page}`).then(setData).catch((e) => toast(e.message, 'error')); }, [page]);

  if (!data) return <LoadingCenter />;

  return (
    <div>
      <div className="card" style={{ padding: 0 }}>
        {data.logs.length === 0 ? (
          <EmptyState icon={IconHistory} title="فعالیتی ثبت نشده است" />
        ) : (
          <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>زمان</th>
                  <th>کاربر</th>
                  <th>عملیات</th>
                  <th>موجودیت</th>
                  <th>جزئیات</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map((l) => (
                  <tr key={l.id}>
                    <td className="dim">{fmtDateTime(l.created_at)}</td>
                    <td>{l.username || '—'}</td>
                    <td><span className="badge badge-gray">{actionFa(l.action)}</span></td>
                    <td className="dim text-sm">{l.entity_type ? `${l.entity_type}${l.entity_id ? ` #${l.entity_id}` : ''}` : '—'}</td>
                    <td className="dim text-sm" style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.details || '—'}</td>
                    <td className="dim text-sm" dir="ltr">{l.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {data.pages > 1 && (
        <div className="pagination">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
          <span className="muted text-sm">صفحه {faNum(page)} از {faNum(data.pages)}</span>
          <button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>بعدی</button>
        </div>
      )}
    </div>
  );
}
