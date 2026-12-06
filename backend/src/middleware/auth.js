import { verifyToken, extractTokenFromRequest } from '../utils/auth.js';
import { one } from '../db/schema.js';
import {
  hasPermission,
  isStaffRole,
  listPermissions,
} from '../services/rbac.js';

async function loadUserWithRetry(userId, maxAttempts = 3) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await one('SELECT * FROM users WHERE id = ?', [userId]);
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 150));
      }
    }
  }
  throw lastErr;
}

export async function requireAuth(req, res, next) {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập', code: 'NO_TOKEN' });
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return res.status(401).json({ error: 'Token không hợp lệ hoặc đã hết hạn', code: 'TOKEN_INVALID' });
  }

  let user;
  try {
    user = await loadUserWithRetry(payload.id, 3);
  } catch (dbErr) {
    console.error('[requireAuth] DB transient error:', dbErr?.message || dbErr);
    return res.status(503).json({
      error: 'Máy chủ đang đồng bộ dữ liệu, vui lòng thử lại sau giây lát',
      retryable: true,
    });
  }

  if (!user) {
    return res.status(401).json({ error: 'Tài khoản không tồn tại', code: 'USER_NOT_FOUND' });
  }
  if (
    payload.ver !== undefined &&
    Number(payload.ver || 0) !== Number(user.auth_version || 0)
  ) {
    return res.status(401).json({ error: 'Phiên đăng nhập đã hết hiệu lực', code: 'AUTH_VERSION_MISMATCH' });
  }
  if (user.status === 'banned') {
    return res.status(403).json({ error: 'Tài khoản đã bị khóa' });
  }
  if (!user.email_verified_at) {
    return res.status(403).json({
      error: 'Vui lòng xác minh email trước khi sử dụng tài khoản',
      verificationRequired: true,
    });
  }
  req.user = user;
  next();
}

export async function optionalAuth(req, res, next) {
  const token = extractTokenFromRequest(req);
  if (token) {
    try {
      const payload = verifyToken(token);
      const user = await loadUserWithRetry(payload.id, 2);
      if (
        user &&
        user.status !== 'banned' &&
        Boolean(user.email_verified_at) &&
        (payload.ver === undefined || Number(payload.ver || 0) === Number(user.auth_version || 0))
      ) {
        req.user = user;
      }
    } catch {
      /* ignore */
    }
  }
  next();
}

/** Staff: admin / finance / support / super_admin */
export async function requireAdmin(req, res, next) {
  await requireAuth(req, res, async () => {
    if (!isStaffRole(req.user?.role)) {
      return res.status(403).json({ error: 'Không có quyền admin' });
    }
    next();
  });
}

/** Quyền chi tiết: requirePermission('orders.approve') */
export function requirePermission(permission) {
  return async (req, res, next) => {
    const authorize = () => {
      if (!hasPermission(req.user?.role, permission)) {
        return res.status(403).json({
          error: `Thiếu quyền: ${permission}`,
          role: req.user?.role,
          permissions: listPermissions(req.user?.role),
        });
      }
      next();
    };
    if (req.user) return authorize();
    await requireAuth(req, res, authorize);
  };
}
