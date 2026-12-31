const crypto = require('node:crypto');

const JWT_SECRET =
  process.env.JWT_SECRET || 'healthlife_dev_secret_change_in_production';

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}

function signToken(payload, expiresInSec = 7 * 24 * 3600) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const nowSec = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({ ...payload, iat: nowSec, exp: nowSec + expiresInSec })
  );
  const sig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  const parts = String(token).split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function attachRequestId(req, res, next) {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

function sendError(req, res, status, code, message) {
  return res.status(status).json({
    error: {
      code,
      message,
      requestId: req.requestId,
    },
  });
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return sendError(req, res, 401, 'UNAUTHORIZED', 'Thiếu token xác thực.');
  }

  const decoded = verifyToken(token);
  if (!decoded || !decoded.sub) {
    return sendError(req, res, 401, 'INVALID_TOKEN', 'Phiên đăng nhập hết hạn hoặc không hợp lệ.');
  }

  req.user = {
    id: decoded.sub,
    email: decoded.email,
    role: decoded.role || 'user',
  };
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return sendError(req, res, 403, 'FORBIDDEN', 'Chỉ Quản trị viên có quyền truy cập.');
  }
  next();
}

const rateBucket = new Map();
function authRateLimit(req, res, next) {
  const key = req.ip || 'local';
  const now = Date.now();
  const windowMs = 60_000;
  const maxAttempts = 30;
  const entry = rateBucket.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  rateBucket.set(key, entry);
  if (entry.count > maxAttempts) {
    return sendError(req, res, 429, 'RATE_LIMITED', 'Thao tác quá nhanh, vui lòng thử lại sau.');
  }
  next();
}

module.exports = {
  signToken,
  verifyToken,
  attachRequestId,
  sendError,
  requireAuth,
  requireAdmin,
  authRateLimit,
};
