import { useEffect, useState } from 'react';
import { publicApi } from './api';

// Cấu hình công khai (mức rút, số ngày đối soát, kênh hỗ trợ): tải một lần, mọi trang dùng chung.
let saved = null;
let loading = null;

// Lọc cả cấu hình từ máy chủ chưa cập nhật.
function cleanSupport(support = {}) {
  const sample = /(?:^|\/)@?(?:YourCashback_bot|your_admin|your_zalo_group|your\.fanpage|0901234567)\/?(?:[?#].*)?$/i;
  return Object.fromEntries(Object.entries(support).filter(([, value]) => !sample.test(String(value).trim())));
}

export function loadConfig() {
  if (saved) return Promise.resolve(saved);
  loading ||= publicApi
    .config()
    .then((config) => (saved = { ...config, support: cleanSupport(config.support) }))
    .finally(() => {
      loading = null;
    });
  return loading;
}

export default function useConfig() {
  const [config, setConfig] = useState(saved);
  useEffect(() => {
    let alive = true;
    loadConfig()
      .then((next) => alive && setConfig(next))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return config;
}

export function terms(config) {
  return {
    minWithdraw: Number(config?.minWithdraw ?? 20000),
    holdDays: Number(config?.holdDays ?? 7),
    fastFee: Number(config?.autoPayoutFee ?? 4200),
    fastMin: Number(config?.autoPayoutMin ?? 50000),
    fastMax: Number(config?.autoPayoutLimit ?? 0),
    fastEnabled: config?.autoPayoutEnabled === true,
  };
}

const toUrl = (value, base) => {
  const text = String(value || '').trim();
  if (!text) return '';
  return /^(https?:|mailto:|tel:)/.test(text) ? text : `${base}${text.replace(/^@/, '')}`;
};

// Kênh hỗ trợ Admin đã khai trong Cài đặt; kênh để trống thì không hiện.
export function supportChannels(support = {}) {
  const handle = (url) => {
    const name = url.replace(/^https?:\/\/[^/]+\//, '').replace(/\/$/, '');
    return name && !/[/?]/.test(name) ? `@${name}` : '';
  };
  const telegram = toUrl(support.telegram, 'https://t.me/');
  const zalo = toUrl(support.zaloGroup || support.zalo, 'https://zalo.me/');
  const facebook = toUrl(support.facebook, 'https://fb.com/');
  const bot = toUrl(support.telegramBot, 'https://t.me/');
  return [
    telegram && { id: 'telegram', href: telegram, label: 'Telegram', note: handle(telegram) || 'Nhắn trực tiếp', icon: 'send' },
    zalo && { id: 'zalo', href: zalo, label: 'Zalo', note: 'Hỏi về đơn hàng và tài khoản', icon: 'chat' },
    facebook && { id: 'facebook', href: facebook, label: 'Facebook', note: handle(facebook) || 'Nhắn qua trang', icon: 'globe' },
    bot && { id: 'bot', href: bot, label: 'Bot tạo link trên Telegram', note: handle(bot), icon: 'bot' },
    support.email && { id: 'email', href: `mailto:${support.email}`, label: 'Email', note: support.email, icon: 'mail' },
  ].filter(Boolean);
}
