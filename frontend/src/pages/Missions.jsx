import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import Leaderboard from '../components/Leaderboard';
import { openInstall } from '../components/nav';
import { Chips, Empty, Loading, Notice, Page, PageHead, Spinner, Tabs } from '../components/ui';
import { formatVnd, gamificationApi } from '../lib/api';
import { isAppInstalledSync } from '../lib/appMode';

// Mỗi loại nhiệm vụ: biểu tượng, đơn vị đếm và nơi để làm
const KINDS = {
  order_count: { icon: 'orders', unit: 'đơn', to: '/links', go: 'Tạo link mua' },
  referral_count: { icon: 'users', unit: 'bạn', to: '/referrals', go: 'Lấy link mời' },
  withdraw_count: { icon: 'withdraw', unit: 'lần rút', to: '/withdraw', go: 'Đi rút tiền' },
  save_product: { icon: 'bookmark', unit: 'món', to: '/links', go: 'Tìm món để lưu' },
  bind_telegram: { icon: 'send', unit: '', to: '/guide?tab=telegram', go: 'Nối Telegram' },
  pwa_install: { icon: 'smartphone', unit: '', go: 'Xem cách thêm' },
};

const FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'in_progress', label: 'Đang làm' },
  { id: 'pending', label: 'Chờ duyệt' },
  { id: 'completed', label: 'Đã nhận' },
];

const stateOf = (mission) => {
  if (mission.isClaimed) return 'completed';
  if (mission.approvalStatus === 'pending_admin') return 'pending';
  return 'in_progress';
};

const canClaim = (mission) =>
  stateOf(mission) === 'in_progress' && (mission.isReadyToClaim || mission.isCompleted || (mission.targetType === 'pwa_install' && isAppInstalledSync()));

// Nhiệm vụ mẫu cũ nói về tệp cài đặt không còn; Admin tự đặt tên khác thì giữ tên đó.
function wording(mission) {
  if (mission.targetType === 'pwa_install' && /apk|tải (app|ứng dụng)/i.test(`${mission.title} ${mission.description}`)) {
    return { title: 'Thêm CashZone vào màn hình chính', description: 'Mở CashZone bằng một chạm như một ứng dụng. Thêm xong, mở từ biểu tượng rồi quay lại đây nhận thưởng.' };
  }
  return mission;
}

function Mission({ mission, busy, onClaim }) {
  const { user } = useAuth();
  const kind = KINDS[mission.targetType] || { icon: 'target', unit: '' };
  const text = wording(mission);
  const state = stateOf(mission);
  const goal = Math.max(1, Number(mission.targetCount) || 1);
  const now = Math.min(goal, Number(mission.currentProgress) || 0);
  const ready = user && canClaim(mission);

  return (
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4 gap-y-3 py-5 md:grid-cols-[2.75rem_minmax(0,1fr)_7rem_11rem] md:items-center">
      <span className={`grid h-11 w-11 place-items-center rounded-xl ${state === 'completed' ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'}`}>
        <Icon name={state === 'completed' ? 'check' : kind.icon} size={22} />
      </span>
      <div className="min-w-0">
        <h3 className="font-bold">{text.title}</h3>
        <p className="mt-0.5 text-sm soft">{text.description}</p>
        {goal > 1 && state !== 'completed' && (
          <div className="mt-2.5 flex max-w-md items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label={`Tiến độ: ${text.title}`} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={now}>
              <div className="h-full rounded-full bg-brand-600 dark:bg-brand-400" style={{ width: `${(now / goal) * 100}%` }} />
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums">
              {now}/{goal} {kind.unit}
            </span>
          </div>
        )}
      </div>
      <p className="money col-start-2 text-xl leaf md:col-start-auto md:text-right">+{formatVnd(mission.rewardAmount)}</p>
      <div className="col-start-2 md:col-start-auto md:justify-self-end">
        {state === 'completed' ? (
          <span className="font-semibold soft">Đã nhận thưởng</span>
        ) : state === 'pending' ? (
          <span className="font-semibold text-amber-800 dark:text-amber-300">Đang chờ duyệt</span>
        ) : ready ? (
          <button type="button" className="btn-primary" disabled={busy} onClick={() => onClaim(mission)}>
            {busy && <Spinner />}
            {busy ? 'Đang nhận' : 'Nhận thưởng'}
          </button>
        ) : mission.targetType === 'pwa_install' ? (
          <button type="button" className="btn-secondary" onClick={openInstall}>
            {kind.go}
          </button>
        ) : (
          kind.to && (
            <Link to={kind.to} className="btn-secondary no-underline">
              {kind.go}
            </Link>
          )
        )}
      </div>
    </li>
  );
}

export default function Missions() {
  const { user, refresh } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'xep-hang' ? 'ranking' : 'missions';
  const [filter, setFilter] = useState('all');
  const [missions, setMissions] = useState(null);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await gamificationApi.missions();
      setMissions(data?.missions || []);
    } catch (err) {
      setMissions((now) => now || []);
      setMessage({ tone: 'bad', text: err.message || 'Chưa tải được nhiệm vụ. Bạn mở lại trang nhé.' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, user?.id]);

  async function claim(mission) {
    setBusy(mission.id);
    setMessage(null);
    try {
      const res = await gamificationApi.claimMission(mission.id);
      setMessage({ tone: res.pendingAdmin ? 'info' : 'good', text: res.message || `Đã cộng ${formatVnd(mission.rewardAmount)} vào ví.` });
      await Promise.allSettled([load(), refresh()]);
      window.dispatchEvent(new Event('missions-updated'));
    } catch (err) {
      setMessage({ tone: 'bad', text: err.message || 'Chưa nhận được thưởng. Bạn thử lại nhé.' });
    } finally {
      setBusy(null);
    }
  }

  const rows = (missions || [])
    .filter((mission) => filter === 'all' || stateOf(mission) === filter)
    .sort((a, b) => Number(canClaim(b)) - Number(canClaim(a)) || Number(a.isClaimed) - Number(b.isClaimed));
  const waiting = (missions || []).filter(canClaim).length;

  return (
    <Page>
      <PageHead title="Nhiệm vụ" text="Làm xong thì bấm nhận, tiền cộng vào ví. Thưởng mời bạn được duyệt tay trước khi cộng." />
      <div>
        <Tabs
          label="Nhiệm vụ và xếp hạng"
          value={tab}
          onChange={(id) => setParams(id === 'ranking' ? { tab: 'xep-hang' } : {}, { replace: true })}
          items={[
            { id: 'missions', label: 'Nhiệm vụ', count: user ? waiting : 0 },
            { id: 'ranking', label: 'Xếp hạng tháng' },
          ]}
        />
        {message && (
          <Notice tone={message.tone} className="mt-5">
            {message.text}
          </Notice>
        )}
        {tab === 'ranking' ? (
          <div className="pt-7">
            <Leaderboard />
          </div>
        ) : (
          <div className="pt-6">
            {user ? (
              <Chips label="Lọc nhiệm vụ" value={filter} onChange={setFilter} items={FILTERS} />
            ) : (
              <Link to="/login?redirect=/missions" className="btn-primary btn-tall no-underline">
                Đăng nhập để làm nhiệm vụ
              </Link>
            )}
            {!missions ? (
              <div className="mt-4">
                <Loading rows={5} />
              </div>
            ) : rows.length ? (
              <ul className="mt-2 divided">
                {rows.map((mission) => (
                  <Mission key={mission.id} mission={mission} busy={busy === mission.id} onClaim={claim} />
                ))}
              </ul>
            ) : (
              <Empty
                icon="target"
                title={filter === 'pending' ? 'Không có thưởng nào chờ duyệt' : filter === 'completed' ? 'Bạn chưa nhận thưởng nào' : 'Chưa có nhiệm vụ nào'}
                text={filter === 'all' ? 'Khi có nhiệm vụ mới, nó sẽ hiện ở đây.' : 'Chọn mục Tất cả để xem mọi nhiệm vụ.'}
              />
            )}
          </div>
        )}
      </div>
    </Page>
  );
}
