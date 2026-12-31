// Đăng nhập nhanh bằng Face ID hoặc vân tay của chính máy này.
// Chỉ mở được khi khách đã tự bật trong Hồ sơ và máy xác nhận đúng người.
import { getToken } from './api';

const KEYS = { on: 'cz_biometric_enabled', token: 'cz_biometric_token', id: 'cz_biometric_cred_id', who: 'cz_biometric_user' };

const get = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const quickSignInOn = () => get(KEYS.on) === '1' && Boolean(get(KEYS.token)) && Boolean(get(KEYS.id));
export const quickSignInName = () => get(KEYS.who) || '';

// Bản cũ cất khóa đăng nhập cả khi chưa bật: ai cầm máy cũng vào được. Dọn khi mở trang.
export function forgetStrayKey() {
  if (get(KEYS.token) && !quickSignInOn()) turnOffQuickSignIn();
}

export function turnOffQuickSignIn() {
  try {
    Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
  } catch {
    /* trình duyệt chặn lưu trữ */
  }
}

const random = (size) => window.crypto.getRandomValues(new Uint8Array(size));

export async function turnOnQuickSignIn(user) {
  const able = await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => false);
  if (!able) throw new Error('Máy hoặc trình duyệt này chưa bật Face ID hay vân tay.');
  const name = user?.email || user?.phone || user?.name || 'CashZone';
  let made;
  try {
    made = await navigator.credentials.create({
      publicKey: {
        challenge: random(32),
        rp: { name: 'CashZone' },
        user: { id: random(16), name, displayName: user?.name || name },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000,
      },
    });
  } catch {
    throw new Error('Chưa bật được vì máy chưa xác nhận. Bạn thử lại nhé.');
  }
  localStorage.setItem(KEYS.id, btoa(String.fromCharCode(...new Uint8Array(made.rawId))));
  localStorage.setItem(KEYS.token, getToken() || '');
  localStorage.setItem(KEYS.who, name);
  localStorage.setItem(KEYS.on, '1');
}

/** Trả về khóa đăng nhập sau khi máy xác nhận đúng người. */
export async function quickSignIn() {
  try {
    await navigator.credentials.get({
      publicKey: {
        challenge: random(32),
        allowCredentials: [{ id: Uint8Array.from(atob(get(KEYS.id)), (letter) => letter.charCodeAt(0)), type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000,
      },
    });
  } catch {
    throw new Error('Máy chưa xác nhận được bạn. Nhập mật khẩu để vào nhé.');
  }
  return get(KEYS.token);
}
