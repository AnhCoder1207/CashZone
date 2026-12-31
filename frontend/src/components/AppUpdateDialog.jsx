import { useEffect, useState } from 'react';
import { apiUrl } from '../lib/api';
import { Modal } from './ui';

/** Chỉ hiện trong ứng dụng Android khi máy chủ có bản mới hơn. */
export default function AppUpdateDialog() {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    const match = (navigator.userAgent || '').match(/CashZoneAndroid\/(\d+)\.(\d+)\.(\d+)/i);
    if (!match && window.Capacitor?.getPlatform?.() !== 'android') return;
    const current = match ? Number(match[1]) * 100 + Number(match[2]) * 10 + Number(match[3]) : 0;
    fetch(apiUrl('/api/public/app-version'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((next) => {
        if (!next?.versionCode || !next?.version) return;
        if (current > 0 && current >= Number(next.versionCode)) return;
        const seen = Number(localStorage.getItem(`cz_dismiss_app_update_${next.version}`) || 0);
        if (seen && Date.now() - seen < 12 * 3600 * 1000) return;
        setInfo({ ...next, current: match ? `${match[1]}.${match[2]}.${match[3]}` : '' });
      })
      .catch(() => {});
  }, []);

  if (!info) return null;
  const later = () => {
    localStorage.setItem(`cz_dismiss_app_update_${info.version}`, String(Date.now()));
    setInfo(null);
  };
  return (
    <Modal
      open
      onClose={later}
      title={`Có bản CashZone ${info.version}`}
      foot={
        <>
          <button type="button" className="btn-quiet" onClick={later}>
            Để sau
          </button>
          <a href={info.playStoreUrl} target="_blank" rel="noreferrer" className="btn-primary no-underline">
            Cập nhật
          </a>
        </>
      }
    >
      {info.current && <p className="soft">Bạn đang dùng bản {info.current}.</p>}
      {info.releaseNotes?.length > 0 && (
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          {info.releaseNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      {info.apkUrl && (
        <a href={info.apkUrl} download="CashZone-Latest.apk" className="mt-4 inline-block font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">
          Tải tệp APK trực tiếp
        </a>
      )}
    </Modal>
  );
}
