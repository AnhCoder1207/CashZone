import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';
import { one, many, run } from '../db/schema.js';
import { sendTelegram } from './telegram.js';

const execAsync = promisify(exec);

const LOG_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../data/logs');
// Mặc định chỉ theo dõi. Đặt WATCHDOG_AUTO_RESTART=1 để cho phép tự khởi động lại PM2/MySQL/backend.
const AUTO_RESTART = process.env.WATCHDOG_AUTO_RESTART === '1';
const AI_QUEUE_FILE = path.join(LOG_DIR, 'ai_error_queue.json');

// Bộ nhớ chống spam lỗi trùng lặp (5 phút / cùng 1 message)
const recentErrorCache = new Map();
const consecutiveFailures = {
  backend: 0,
  frontend: 0,
  autoblog: 0,
  database: 0,
};
const lastHealTelegramAt = {
  frontend: 0,
  autoblog: 0,
};
const HEAL_TELEGRAM_COOLDOWN_MS = 6 * 60 * 60 * 1000; // Tối đa 1 thông báo / 6 giờ để tránh spam Telegram

let tableInitialized = false;

async function ensureErrorTable() {
  if (tableInitialized) return;
  try {
    await run(`
      CREATE TABLE IF NOT EXISTS system_error_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source TEXT NOT NULL DEFAULT 'frontend',
        error_type TEXT DEFAULT 'runtime',
        message TEXT NOT NULL,
        stack TEXT DEFAULT '',
        url TEXT DEFAULT '',
        suspected_file TEXT DEFAULT '',
        ai_fix_prompt TEXT DEFAULT '',
        status TEXT DEFAULT 'open',
        occurrences INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      )
    `);
    tableInitialized = true;
  } catch (e) {
    console.error('[SelfHealing] ensureErrorTable error:', e.message);
  }
}

/**
 * Tự động suy luận file mã nguồn gốc từ URL trang hoặc tên chunk JS bị lỗi
 */
function inferSourceFile({ message = '', stack = '', url = '' }) {
  const combined = `${message} ${stack} ${url}`;
  if (/Admin-[A-Za-z0-9_-]+\.js|\/admin\b/i.test(combined)) {
    if (/tab=blog/i.test(url)) return 'frontend/src/components/AdminBlogHub.jsx (hoặc frontend/src/pages/Admin.jsx)';
    return 'frontend/src/pages/Admin.jsx';
  }
  if (/Blog-[A-Za-z0-9_-]+\.js|\/blog\b/i.test(combined)) return 'frontend/src/pages/Blog.jsx';
  if (/Dashboard-[A-Za-z0-9_-]+\.js|\/dashboard\b/i.test(combined)) return 'frontend/src/pages/Dashboard.jsx';
  if (/Links-[A-Za-z0-9_-]+\.js|\/links\b/i.test(combined)) return 'frontend/src/pages/Links.jsx';
  if (/Wallet-[A-Za-z0-9_-]+\.js|\/wallet\b/i.test(combined)) return 'frontend/src/pages/Wallet.jsx';
  if (/Orders-[A-Za-z0-9_-]+\.js|\/orders\b/i.test(combined)) return 'frontend/src/pages/Orders.jsx';
  if (/Withdraw-[A-Za-z0-9_-]+\.js|\/withdraw\b/i.test(combined)) return 'frontend/src/pages/Withdraw.jsx';
  if (/Deals-[A-Za-z0-9_-]+\.js|\/deals\b/i.test(combined)) return 'frontend/src/pages/Deals.jsx';
  if (/Vouchers-[A-Za-z0-9_-]+\.js|\/vouchers\b/i.test(combined)) return 'frontend/src/pages/Vouchers.jsx';
  if (/file:\/\/\/C:\/laragon\/www\/recashvn\/([^\s:)]+)/i.test(combined)) {
    const m = combined.match(/file:\/\/\/C:\/laragon\/www\/recashvn\/([^\s:)]+)/i);
    return m[1];
  }
  return 'frontend/src/App.jsx';
}

/**
 * Tạo Prompt chuẩn kỹ thuật để gửi thẳng cho AI sửa lỗi trong 1 nốt nhạc
 */
function buildAiFixPrompt({ source, type, message, stack, url, suspectedFile }) {
  const shortStack = String(stack || '')
    .split('\n')
    .slice(0, 6)
    .join('\n');
  return (
    `[AI AUTO-FIX REQUEST - CashZone.vn]\n` +
    `- Phân hệ: ${source} (${type})\n` +
    `- URL xảy ra lỗi: ${url || 'N/A'}\n` +
    `- File nghi vấn: C:\\laragon\\www\\recashvn\\${suspectedFile}\n` +
    `- Thông báo lỗi: ${message}\n` +
    `- Stack trace:\n${shortStack}\n` +
    `-> Yêu cầu AI: Kiểm tra file ${suspectedFile}, sửa triệt để lỗi "${message}", chạy npm run build kiểm tra không còn lỗi và khởi động lại PM2.`
  );
}

/**
 * Ghi nhận lỗi từ Frontend / Backend, lưu vào Queue cho AI và báo ngay về Telegram Admin
 */
export async function captureAndAnalyzeError({
  source = 'frontend',
  type = 'runtime_error',
  message = 'Unknown error',
  stack = '',
  componentStack = '',
  url = '',
  userAgent = '',
} = {}) {
  await ensureErrorTable();

  const cleanMsg = String(message || 'Unknown error').trim().slice(0, 500);
  const combinedText = `${cleanMsg}\n${stack || ''}\n${componentStack || ''}`;
  // Bỏ qua các lỗi mạng phía trình duyệt của khách, lỗi nạp chunk cũ sau khi deploy (Safari/Chrome), hoặc extension trình duyệt (chrome-extension://, Urban VPN M_ID, v.v.)
  if (
    /ResizeObserver loop|Script error\.|Failed to fetch|NetworkError|Load failed|Importing a module script failed|dynamically imported module|Unable to preload CSS|ChunkLoadError|chrome-extension:\/\/|moz-extension:\/\/|safari-extension:\/\/|safari-web-extension:\/\/|reading 'M_ID'/i.test(
      combinedText
    )
  ) {
    return { ok: true, ignored: true };
  }

  const dedupKey = `${source}:${cleanMsg.slice(0, 120)}`;
  const now = Date.now();
  const lastSeen = recentErrorCache.get(dedupKey) || 0;

  const suspectedFile = inferSourceFile({ message: cleanMsg, stack, url });
  const fullStack = [stack, componentStack].filter(Boolean).join('\n--- Component Stack ---\n').slice(0, 3000);
  const aiFixPrompt = buildAiFixPrompt({
    source,
    type,
    message: cleanMsg,
    stack: fullStack,
    url,
    suspectedFile,
  });

  // Lưu hoặc tăng bộ đếm trong DB
  try {
    const existing = await one(
      `SELECT id, occurrences FROM system_error_logs WHERE message = ? AND status = 'open' ORDER BY id DESC LIMIT 1`,
      [cleanMsg]
    );
    if (existing) {
      await run(
        `UPDATE system_error_logs SET occurrences = occurrences + 1, updated_at = datetime('now'), stack = ?, url = ? WHERE id = ?`,
        [fullStack, url, existing.id]
      );
    } else {
      await run(
        `INSERT INTO system_error_logs (source, error_type, message, stack, url, suspected_file, ai_fix_prompt, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`,
        [source, type, cleanMsg, fullStack, url, suspectedFile, aiFixPrompt]
      );
    }
  } catch (e) {
    console.error('[SelfHealing] DB log error:', e.message);
  }

  // Ghi ra file JSON để AI Assistant có thể đọc trực tiếp bất cứ lúc nào
  try {
    if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
    let queue = [];
    if (fs.existsSync(AI_QUEUE_FILE)) {
      queue = JSON.parse(fs.readFileSync(AI_QUEUE_FILE, 'utf8') || '[]');
    }
    queue.unshift({
      timestamp: new Date().toISOString(),
      source,
      type,
      message: cleanMsg,
      url,
      suspectedFile,
      stack: fullStack.slice(0, 1200),
      aiFixPrompt,
      userAgent: String(userAgent || '').slice(0, 150),
    });
    fs.writeFileSync(AI_QUEUE_FILE, JSON.stringify(queue.slice(0, 50), null, 2), 'utf8');
  } catch (e) {
    // ignore file error
  }

  // Nếu lỗi này vừa báo trong vòng 5 phút qua thì không spam Telegram thêm
  if (now - lastSeen < 5 * 60 * 1000) {
    return { ok: true, deduplicated: true, aiFixPrompt };
  }
  recentErrorCache.set(dedupKey, now);

  // Bắn cảnh báo kèm Prompt Fix cho AI về Telegram Admin
  const tgText =
    `🚨 <b>[PHÁT HIỆN LỖI HỆ THỐNG - CẦN AI FIX]</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `📍 <b>Phân hệ:</b> <code>${source.toUpperCase()} (${type})</code>\n` +
    `🔗 <b>URL:</b> <code>${url || 'Backend Server'}</code>\n` +
    `📂 <b>File nghi vấn:</b> <code>${suspectedFile}</code>\n` +
    `❌ <b>Lỗi:</b> <code>${cleanMsg.replace(/[<>&]/g, '')}</code>\n\n` +
    `🤖 <b>Prompt gửi AI Fix ngay:</b>\n` +
    `<pre>${aiFixPrompt.replace(/[<>&]/g, '')}</pre>`;

  await sendTelegram(tgText, { parse_mode: 'HTML' }).catch(() => {});

  return {
    ok: true,
    suspectedFile,
    aiFixPrompt,
  };
}

/**
 * Watchdog tự động kiểm tra sức khỏe toàn hệ thống mỗi 60 giây & Tự phục hồi (Self-Healing)
 * Đảm bảo website https://cashzone.vn luôn LIVE 100% 24/7
 */
export async function runSelfHealingWatchdogTick() {
  const report = {
    timestamp: new Date().toISOString(),
    database: 'ok',
    frontend: 'ok',
    autoblog: 'ok',
    healedActions: [],
  };

  // 1. Kiểm tra SQLite Database & Tự động dọn WAL nếu quá lớn (> 25MB)
  try {
    await one('SELECT 1 AS ok');
    consecutiveFailures.database = 0;

    const walPath = 'C:\\laragon\\www\\recashvn\\backend\\data\\cashback.db-wal';
    if (fs.existsSync(walPath)) {
      const walSizeMb = fs.statSync(walPath).size / (1024 * 1024);
      if (walSizeMb > 25) {
        await run('PRAGMA wal_checkpoint(PASSIVE);');
        report.healedActions.push(`Tự động thu gọn SQLite WAL (${walSizeMb.toFixed(1)}MB)`);
      }
    }
  } catch (dbErr) {
    consecutiveFailures.database++;
    report.database = `error: ${dbErr.message}`;
  }

  // 1b. Kiểm tra Backend API Server (Port 4000) — Nếu port 4000 không phản hồi 2 lần liên tiếp thì tự thoát để PM2 khởi động lại ngay
  try {
    const res = await fetch(`http://127.0.0.1:${process.env.PORT || 4000}/api/ping`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok && res.status >= 500) throw new Error(`HTTP ${res.status}`);
    consecutiveFailures.backend = 0;
  } catch (beErr) {
    consecutiveFailures.backend++;
    report.backend = `fail (${consecutiveFailures.backend}): ${beErr.message}`;
    if (AUTO_RESTART && consecutiveFailures.backend >= 2) {
      console.error(`[SelfHealing] Port 4000 không phản hồi (${beErr.message}), tự khởi động lại cashzone-backend...`);
      setTimeout(() => process.exit(1), 500);
    }
  }

  // 2. Kiểm tra Frontend Server (Port 5173) — Nếu treo 2 lần liên tiếp thì tự động pm2 restart cashzone-frontend
  try {
    const res = await fetch('http://127.0.0.1:5173/', {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok && res.status >= 500) throw new Error(`HTTP ${res.status}`);
    consecutiveFailures.frontend = 0;
  } catch (feErr) {
    consecutiveFailures.frontend++;
    report.frontend = `fail (${consecutiveFailures.frontend}): ${feErr.message}`;
    if (AUTO_RESTART && consecutiveFailures.frontend >= 2) {
      try {
        await execAsync('pm2 restart cashzone-frontend', { timeout: 20000 });
        consecutiveFailures.frontend = 0;
        const msg = `🛠️ [Self-Healing Watchdog] Phát hiện cashzone-frontend không phản hồi (${feErr.message}) -> Đã tự động khởi động lại cashzone-frontend thành công, đảm bảo web luôn LIVE!`;
        report.healedActions.push(msg);
        await sendTelegram(msg).catch(() => {});
      } catch (restartErr) {
        console.error('[SelfHealing] Failed to restart frontend:', restartErr.message);
      }
    }
  }

  // 3. Kiểm tra AutoBlog Server (Port 3000) — Nếu treo 3 lần liên tiếp thì tự động đảm bảo MySQL84 + pm2 restart autoblog
  try {
    const res = await fetch('http://127.0.0.1:3000/api/bridge/status', {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok && res.status >= 500) throw new Error(`HTTP ${res.status}`);
    consecutiveFailures.autoblog = 0;
  } catch (abErr) {
    consecutiveFailures.autoblog++;
    report.autoblog = `fail (${consecutiveFailures.autoblog}): ${abErr.message}`;
    if (AUTO_RESTART && consecutiveFailures.autoblog >= 3) {
      try {
        await execAsync('net start MySQL84', { timeout: 15000 }).catch(() => {});
        await execAsync('pm2 restart 1 2', { timeout: 20000 });
        consecutiveFailures.autoblog = 0;
        const msg = `🛠️ [Self-Healing Watchdog] Phát hiện AutoBlog Server treo (${abErr.message}) -> Đã tự động khởi động lại MySQL84 & PM2 #1 & #2 thành công!`;
        report.healedActions.push(msg);
        const now = Date.now();
        if (now - lastHealTelegramAt.autoblog > HEAL_TELEGRAM_COOLDOWN_MS) {
          lastHealTelegramAt.autoblog = now;
          await sendTelegram(msg).catch(() => {});
        }
      } catch (restartErr) {
        console.error('[SelfHealing] Failed to restart autoblog:', restartErr.message);
      }
    }
  }

  return report;
}

export async function getSystemErrorLogs(limit = 30) {
  await ensureErrorTable();
  const logs = await many(
    `SELECT * FROM system_error_logs ORDER BY updated_at DESC, id DESC LIMIT ?`,
    [Number(limit) || 30]
  );
  return logs;
}

export async function clearSystemErrorLogs() {
  await ensureErrorTable();
  await run(`UPDATE system_error_logs SET status = 'resolved', updated_at = datetime('now') WHERE status = 'open'`);
  if (fs.existsSync(AI_QUEUE_FILE)) {
    fs.writeFileSync(AI_QUEUE_FILE, '[]', 'utf8');
  }
  return { ok: true };
}
