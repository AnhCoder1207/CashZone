import 'dotenv/config';
import { initDb, one, run } from './schema.js';
import { hashPassword, generateReferralCode } from '../utils/auth.js';

async function ensureUser({ email, password, name, role, referralCode, referredBy, campaignCode = null }) {
  const existing = await one('SELECT * FROM users WHERE email = ?', [email]);
  if (existing) {
    if (!existing.email_verified_at) {
      await run(`UPDATE users SET email_verified_at = CURRENT_TIMESTAMP WHERE id = ?`, [existing.id]);
    }
    return one('SELECT * FROM users WHERE id = ?', [existing.id]);
  }
  const info = await run(
    `INSERT INTO users (email, password_hash, name, referral_code, referred_by, role, phone, email_verified_at, campaign_code)
     VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)`,
    [
      email,
      hashPassword(password),
      name,
      referralCode,
      referredBy || null,
      role || 'user',
      '0901234567',
      campaignCode,
    ]
  );
  return one('SELECT * FROM users WHERE id = ?', [info.lastInsertRowid]);
}

async function seedDefaultMissions() {
  try {
    const existingCount = await one('SELECT COUNT(*) as c FROM missions');
    if (Number(existingCount?.c || 0) > 0) return;

    const defaultMissions = [
      ['first_order', 'Đơn hàng đầu tiên', 'Hoàn tất hoặc tạo 1 đơn hàng Sộp Pe / Tóp Tóp Sốp đầu tiên qua hệ thống', 3000, 1],
      ['orders_20', 'Chiến thần mua sắm', 'Tích luỹ 20 đơn mua sắm thành công', 20000, 20],
      ['bind_telegram', 'Liên kết Bot Telegram', 'Liên kết với Bot Telegram ngay để nhận +2.000đ và tạo link hoàn tiền 1 chạm siêu tốc trên Bot', 2000, 1],
      ['invite_5', 'Đại sứ giới thiệu (Mời 5 bạn nhận 50K)', 'Nhận gói thưởng +50.000đ khi mời đủ 5 người bạn đăng ký và phát sinh đơn hàng hợp lệ', 50000, 5],
      ['first_withdraw', 'Khởi đầu tài chính', 'Thực hiện yêu cầu rút tiền đầu tiên về tài khoản', 5000, 1],
    ];

    for (const [code, title, description, reward, target] of defaultMissions) {
      await run(
        `INSERT INTO missions (code, title, description, reward_amount, target_count, active)
         VALUES (?, ?, ?, ?, ?, 1)`,
        [code, title, description, reward, target]
      ).catch(() => {});
    }
  } catch {
    /* ignore if missions schema differs */
  }
}

async function main() {
  await initDb();

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@yourdomain.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
  const adminName = process.env.ADMIN_NAME || 'Super Admin';

  let admin = await one('SELECT * FROM users WHERE email = ? OR role = ?', [
    adminEmail,
    'super_admin',
  ]);

  if (admin) {
    await run(
      `UPDATE users
       SET email = ?, password_hash = ?, role = 'super_admin', name = ?, email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP)
       WHERE id = ?`,
      [adminEmail, hashPassword(adminPassword), adminName, admin.id]
    );
    admin = await one('SELECT * FROM users WHERE id = ?', [admin.id]);
  } else {
    admin = await ensureUser({
      email: adminEmail,
      password: adminPassword,
      name: adminName,
      role: 'super_admin',
      referralCode: 'ADMIN001',
    });
  }

  // Mật khẩu demo nằm trong mã nguồn nên chỉ tạo khi chạy thử trên máy
  const demo = process.env.SEED_DEMO_USER === '1'
    ? await ensureUser({
        email: 'demo@yourdomain.com',
        password: 'Demo@123456',
        name: 'Tài Khoản Demo',
        role: 'user',
        referralCode: 'DEMO2026',
        referredBy: admin.id,
      })
    : null;

  await seedDefaultMissions();

  console.log('====================================================');
  console.log('✅ Khởi tạo Database trắng & tài khoản mặc định xong!');
  // Chạy trên máy chủ thì không ghi mật khẩu vào log
  console.log(`👑 Super Admin : ${adminEmail} / ${process.env.DATABASE_URL ? "(mật khẩu trong ADMIN_PASSWORD)" : adminPassword}`);
  if (demo) console.log(`👤 User Demo   : demo@yourdomain.com / Demo@123456 (Ref: ${demo.referral_code})`);
  console.log(`🗄️ Database    : ${process.env.DATABASE_URL ? 'PostgreSQL' : 'SQLite Local (backend/data/cashback.db)'}`);
  console.log('⚠️ Vui lòng đổi mật khẩu Admin ngay sau khi đăng nhập!');
  console.log('====================================================');
  setTimeout(() => process.exit(0), 200);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
