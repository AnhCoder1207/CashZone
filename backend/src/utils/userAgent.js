/**
 * User-Agent & Client IP Analytics Parser for CashZone
 */

export function extractClientIp(req) {
  if (!req) return '127.0.0.1';
  const cfIp = req.headers?.['cf-connecting-ip'];
  if (cfIp) return String(cfIp).trim();

  const forwarded = req.headers?.['x-forwarded-for'];
  if (forwarded) {
    const ips = String(forwarded).split(',');
    if (ips.length > 0 && ips[0].trim()) {
      return ips[0].trim();
    }
  }

  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}

export function parseUserAgent(uaString = '') {
  const ua = String(uaString || '').trim();
  if (!ua) return '📱 Môi trường Không xác định';

  const isZalo = /Zalo/i.test(ua);
  const isTelegram = /Telegram/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isWindows = /Windows/i.test(ua);
  const isMac = /Macintosh|Mac OS X/i.test(ua);
  const isLinux = /Linux/i.test(ua) && !isAndroid;

  let os = 'OS Không xác định';
  let icon = '💻';

  if (isIOS) {
    icon = '📱';
    const match = ua.match(/OS (\d+_\d+)/i);
    os = match ? `iOS ${match[1].replace('_', '.')}` : 'iOS';
  } else if (isAndroid) {
    icon = '🤖';
    const match = ua.match(/Android (\d+(\.\d+)?)/i);
    os = match ? `Android ${match[1]}` : 'Android';
  } else if (isWindows) {
    icon = '💻';
    if (ua.includes('Windows NT 10.0')) os = 'Windows 10/11';
    else if (ua.includes('Windows NT 6.3')) os = 'Windows 8.1';
    else os = 'Windows';
  } else if (isMac) {
    icon = '💻';
    os = 'macOS';
  } else if (isLinux) {
    icon = '💻';
    os = 'Linux';
  }

  let browser = 'Browser';
  if (isZalo) browser = 'Zalo App';
  else if (isTelegram) browser = 'Telegram';
  else if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return `${icon} ${os} (${browser})`;
}

export async function recordUserSession(userId, req) {
  if (!userId) return;
  try {
    const { run, sqlNow } = await import('../db/schema.js');
    const ip = extractClientIp(req);
    const ua = req.headers?.['user-agent'] || '';
    const device = parseUserAgent(ua);

    // 1. Update users table last_login_ip & last_login_device
    await run(
      `UPDATE users SET
        last_login_ip = ?,
        last_login_device = ?,
        last_login_at = ${sqlNow()},
        last_ip = ?
       WHERE id = ?`,
      [ip, device, ip, userId]
    );

    // 2. Insert into user_sessions history log
    await run(
      `INSERT INTO user_sessions (user_id, ip_address, device_info, user_agent, created_at)
       VALUES (?, ?, ?, ?, ${sqlNow()})`,
      [userId, ip, device, ua]
    );
  } catch (e) {
    console.warn('[session log err]', e.message);
  }
}
