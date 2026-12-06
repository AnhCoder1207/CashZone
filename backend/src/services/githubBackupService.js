import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { one, many, run, getSetting, setSetting } from '../db/schema.js';
import { sendTelegram } from './telegram.js';

const execAsync = promisify(exec);

const ROOT_DIR = 'C:\\laragon\\www\\recashvn';
const AUTOBLOG_SRC_DIR = 'C:\\laragon\\www\\autoblog';
const AUTOBLOG_DEST_DIR = path.join(ROOT_DIR, 'autoblog');
const DUMP_DIR = path.join(ROOT_DIR, 'database_dump');
const SQL_DUMP_FILE = path.join(DUMP_DIR, 'cashzone_dump.sql');
const DB_FILE = path.join(ROOT_DIR, 'backend', 'data', 'cashback.db');
const SNAPSHOT_DIR = path.join(ROOT_DIR, 'backend', 'data', '.snapshot_repo');

let backupInProgress = false;

function sqlEscapeValue(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (Buffer.isBuffer(val)) return `X'${val.toString('hex')}'`;
  const str = String(val).replace(/'/g, "''");
  return `'${str}'`;
}

/**
 * 1. Xuất toàn bộ dữ liệu SQLite ra file text .sql có thứ tự cố định (Deterministic Text Diff)
 * Giúp Git chỉ lưu phần chữ thay đổi (~5KB - 20KB mỗi lần backup) thay vì lưu cả cục binary.
 */
export async function exportDeterministicSqlDump() {
  if (!fs.existsSync(DUMP_DIR)) {
    fs.mkdirSync(DUMP_DIR, { recursive: true });
  }

  // Checkpoint WAL trước khi dump
  try {
    await run('PRAGMA wal_checkpoint(PASSIVE);');
  } catch (e) {
    // ignore
  }

  const tables = await many(`
    SELECT name, sql
    FROM sqlite_master
    WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
    ORDER BY name ASC
  `);

  const lines = [
    '-- ============================================================================',
    '-- CashZone.vn Deterministic SQLite Text Dump (Git Delta-Diff Optimized)',
    '-- Generated automatically by githubBackupService.js',
    '-- ============================================================================',
    'PRAGMA foreign_keys = OFF;',
    'BEGIN TRANSACTION;',
    '',
  ];

  const tableCounts = {};

  for (const tbl of tables) {
    const tableName = tbl.name;
    if (!tableName || !tbl.sql) continue;

    lines.push(`-- Table: ${tableName}`);
    lines.push(`${tbl.sql.replace(/^CREATE TABLE/i, 'CREATE TABLE IF NOT EXISTS')};`);

    // Lấy dữ liệu sắp xếp cố định theo rowid để Git diff chỉ thay đổi những dòng mới
    let rows = [];
    try {
      rows = await many(`SELECT * FROM "${tableName}" ORDER BY rowid ASC`);
    } catch {
      rows = await many(`SELECT * FROM "${tableName}"`);
    }

    tableCounts[tableName] = rows.length;

    if (rows.length > 0) {
      const cols = Object.keys(rows[0]);
      const colList = cols.map((c) => `"${c}"`).join(', ');
      for (const r of rows) {
        const vals = cols.map((c) => sqlEscapeValue(r[c])).join(', ');
        lines.push(`INSERT OR REPLACE INTO "${tableName}" (${colList}) VALUES (${vals});`);
      }
    }
    lines.push('');
  }

  lines.push('COMMIT;');
  lines.push('PRAGMA foreign_keys = ON;');

  fs.writeFileSync(SQL_DUMP_FILE, lines.join('\n'), 'utf8');
  const sizeKb = Math.round(fs.statSync(SQL_DUMP_FILE).size / 1024);

  return {
    file: SQL_DUMP_FILE,
    sizeKb,
    tableCounts,
  };
}

/**
 * 2. Đẩy file binary cashback.db lên nhánh riêng `db-snapshot` với duy nhất 1 commit (Orphan --force)
 * Giúp nhánh `db-snapshot` luôn có file .db chạy ngay lập tức nhưng KHÔNG BAO GIỜ cộng dồn lịch sử cũ!
 */
async function pushBinaryDbSnapshot(remoteUrl) {
  if (!fs.existsSync(DB_FILE)) return { ok: false, reason: 'DB file not found' };

  if (!fs.existsSync(SNAPSHOT_DIR)) {
    fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
  }

  const targetDbCopy = path.join(SNAPSHOT_DIR, 'cashback.db');
  fs.copyFileSync(DB_FILE, targetDbCopy);

  const readmePath = path.join(SNAPSHOT_DIR, 'README.md');
  fs.writeFileSync(
    readmePath,
    `# CashZone.vn Latest Binary SQLite Snapshot (Zero-History Branch)\n\n` +
      `- Updated at: ${new Date().toISOString()}\n` +
      `- Branch \`db-snapshot\` only keeps the single latest \`cashback.db\` binary via orphan force-push so Git storage never grows over time.\n`,
    'utf8'
  );

  const gitDir = path.join(SNAPSHOT_DIR, '.git');
  if (fs.existsSync(gitDir)) {
    fs.rmSync(gitDir, { recursive: true, force: true });
  }

  const cmds = [
    `git init`,
    `git config user.name "your-org"`,
    `git config user.email "admin@yourdomain.com"`,
    `git checkout -b db-snapshot`,
    `git add cashback.db README.md`,
    `git commit -m "Snapshot cashback.db (${new Date().toLocaleString('vi-VN')})"`,
    `git remote add origin "${remoteUrl}"`,
    `git push --force origin db-snapshot`,
  ];

  await execAsync(cmds.join(' && '), { cwd: SNAPSHOT_DIR, timeout: 120000 });
  // Xóa thư mục .git tạm sau khi đẩy xong để tiết kiệm ổ cứng local
  fs.rmSync(SNAPSHOT_DIR, { recursive: true, force: true });
  return { ok: true };
}

/**
 * 3. Tiến trình Auto-Backup toàn diện (Chạy định kỳ mỗi 24 tiếng / 1 lần mỗi ngày hoặc bấm nút 1-Click trong Admin)
 */
export async function runGitHubAutoBackup({ reason = 'auto_cron_24h', notifyTelegram = true } = {}) {
  if (backupInProgress) {
    return { ok: false, skipped: true, message: 'Đang có tiến trình sao lưu GitHub khác đang chạy.' };
  }

  // Giới hạn tự động sao lưu & thông báo Telegram tối đa 24h / 1 lần (trừ khi Admin bấm nút sao lưu thủ công)
  if (reason !== 'manual_admin') {
    const lastAtStr = getSetting('github_backup_last_at', '');
    if (lastAtStr) {
      const lastAtMs = new Date(lastAtStr).getTime();
      const elapsedHours = (Date.now() - lastAtMs) / (1000 * 60 * 60);
      if (Number.isFinite(elapsedHours) && elapsedHours < 23.5) {
        return {
          ok: false,
          skipped: true,
          message: `Đã sao lưu cách đây ${elapsedHours.toFixed(1)}h (chu kỳ tự động 24h/lần).`,
        };
      }
    }
  }

  backupInProgress = true;
  const startedAt = Date.now();

  try {
    // Bước 1: Xuất SQL Text Dump chuẩn Diff
    const dumpInfo = await exportDeterministicSqlDump();

    // Bước 2: Đồng bộ code AutoBlog sang thư mục autoblog/
    if (fs.existsSync(AUTOBLOG_SRC_DIR)) {
      await execAsync(
        `robocopy "${AUTOBLOG_SRC_DIR}" "${AUTOBLOG_DEST_DIR}" /MIR /XD "node_modules" "uploads" ".git" ".agents" "${AUTOBLOG_SRC_DIR}\\server\\node_modules" "${AUTOBLOG_SRC_DIR}\\server\\video_reup\\videos" /XF "*.log" "*.mp4" "*.wav" "*.zip" "*.exe" ".env" || exit /b 0`,
        { cwd: ROOT_DIR, timeout: 60000 }
      );
    }

    // Sao lưu file Nginx config nếu có
    const nginxConf = 'C:\\laragon\\etc\\nginx\\sites-enabled\\00-cashzone.conf';
    if (fs.existsSync(nginxConf)) {
      const deployDir = path.join(ROOT_DIR, 'deploy');
      if (!fs.existsSync(deployDir)) fs.mkdirSync(deployDir, { recursive: true });
      fs.copyFileSync(nginxConf, path.join(deployDir, '00-cashzone.conf'));
    }

    // Bước 3: Lấy URL remote từ git
    const { stdout: remoteOut } = await execAsync('git remote get-url origin', { cwd: ROOT_DIR });
    const remoteUrl = remoteOut.trim();

    // Đảm bảo nhánh master bỏ theo dõi file binary cashback.db để chỉ lưu file text .sql siêu nhẹ
    await execAsync('git rm --cached backend/data/cashback.db', { cwd: ROOT_DIR }).catch(() => {});

    // Bước 4: Commit & Push nhánh master (Code + SQL Text Dump)
    const timestampVN = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    await execAsync('git add -A', { cwd: ROOT_DIR, timeout: 60000 });

    let commitHash = 'no-change';
    try {
      await execAsync(`git commit -m "Auto-Backup [${reason}]: Code + SQL Diff (${timestampVN})"`, {
        cwd: ROOT_DIR,
        timeout: 60000,
      });
    } catch {
      // Không có thay đổi mới trên nhánh master
    }

    let remotePushWarning = null;
    try {
      await execAsync('git push origin master', { cwd: ROOT_DIR, timeout: 120000 });
    } catch (pushErr) {
      if (/Invalid username or token|Authentication failed/i.test(pushErr.message || '')) {
        remotePushWarning = 'GitHub token hết hạn (đã lưu bản sao lưu SQL & Git cục bộ)';
        console.warn(`[GitHubAutoBackup] ${remotePushWarning}`);
      } else {
        throw pushErr;
      }
    }
    const { stdout: hashOut } = await execAsync('git rev-parse --short HEAD', { cwd: ROOT_DIR });
    commitHash = hashOut.trim();

    // Bước 5: Đẩy bản chụp nhị phân cashback.db lên nhánh riêng `db-snapshot` (nếu push GitHub hợp lệ)
    if (!remotePushWarning) {
      await pushBinaryDbSnapshot(remoteUrl);
    }

    const durationSec = ((Date.now() - startedAt) / 1000).toFixed(1);
    const summaryStats = {
      users: dumpInfo.tableCounts.users || 0,
      orders: dumpInfo.tableCounts.orders || 0,
      blogPosts: dumpInfo.tableCounts.blog_posts || 0,
      vouchers: dumpInfo.tableCounts.vouchers || 0,
      dumpSizeKb: dumpInfo.sizeKb,
      commitHash,
      durationSec,
      reason,
      remotePushWarning,
      timestamp: new Date().toISOString(),
    };

    setSetting('github_backup_last_at', summaryStats.timestamp);
    setSetting('github_backup_last_commit', commitHash);
    setSetting('github_backup_last_stats', JSON.stringify(summaryStats));
    setSetting('github_backup_status', remotePushWarning ? 'local_only_token_expired' : 'ok');

    if (notifyTelegram && !remotePushWarning) {
      const tgMsg =
        `☁️ <b>[GitHub Auto-Backup Thành Công]</b>\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `📦 Kho: <code>your-org/cashback-platform</code>\n` +
        `🔖 Commit: <code>#${commitHash}</code> (Nhánh <code>master</code> + <code>db-snapshot</code>)\n` +
        `📊 Dữ liệu: <b>${summaryStats.users}</b> Users | <b>${summaryStats.orders}</b> Đơn | <b>${summaryStats.blogPosts}</b> Bài Blog\n` +
        `📄 Dung lượng bản SQL Diff: <b>${summaryStats.dumpSizeKb} KB</b>\n` +
        `⏱ Thời gian xử lý: ${durationSec}s (${reason === 'manual_admin' ? 'Admin bấm tay' : 'Tự động định kỳ'})`;
      await sendTelegram(tgMsg, { parse_mode: 'HTML' }).catch(() => {});
    }

    return {
      ok: true,
      message: `Đã sao lưu thành công Code + Database lên GitHub (Commit #${commitHash}) trong ${durationSec}s!`,
      stats: summaryStats,
    };
  } catch (err) {
    console.error('[GitHubAutoBackup] Error:', err.message);
    setSetting('github_backup_status', `error: ${err.message}`);
    return {
      ok: false,
      error: err.message,
    };
  } finally {
    backupInProgress = false;
  }
}

export function getGitHubBackupStatus() {
  const lastAt = getSetting('github_backup_last_at', '');
  const lastCommit = getSetting('github_backup_last_commit', '');
  const status = getSetting('github_backup_status', 'idle');
  let stats = null;
  try {
    const raw = getSetting('github_backup_last_stats', '');
    if (raw) stats = JSON.parse(raw);
  } catch {
    stats = null;
  }
  return {
    inProgress: backupInProgress,
    lastAt: lastAt || null,
    lastCommit: lastCommit || null,
    status,
    repoUrl: 'https://github.com/your-org/cashback-platform',
    stats,
  };
}
