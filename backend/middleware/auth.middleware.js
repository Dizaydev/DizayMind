const jwt = require('jsonwebtoken');
const User = require('../models/user.model');

const COOKIE_NAME = 'dizaymind_session';
const JWT_SECRET = process.env.JWT_SECRET;

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  };
}

function expirationMilliseconds(value = '7d') {
  const match = /^(\d+)(s|m|h|d)$/.exec(value);
  if (!match) throw new Error('JWT_EXPIRES_IN debe usar un formato como 15m, 12h o 7d');
  const amounts = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return Number(match[1]) * amounts[match[2]];
}

function issueSession(res, userId) {
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  const token = jwt.sign(
    { sub: userId.toString() },
    JWT_SECRET,
    { algorithm: 'HS256', expiresIn },
  );
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: expirationMilliseconds(expiresIn),
  });
}

function clearSession(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

function publicUser(user) {
  return {
    id: user._id.toString(),
    email: user.email,
    nombre: user.nombre,
    role: user.role,
    createdAt: user.createdAt,
  };
}

async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token || !JWT_SECRET) {
    return res.status(401).json({ error: 'Sesión no válida o expirada' });
  }

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    clearSession(res);
    return res.status(401).json({ error: 'Sesión no válida o expirada' });
  }

  if (!payload.sub) {
    clearSession(res);
    return res.status(401).json({ error: 'Sesión no válida o expirada' });
  }

  // Se consulta la base de datos en cada petición: rol y existencia no dependen del JWT.
  const user = await User.findById(payload.sub).select('email nombre role createdAt');
  if (!user) {
    clearSession(res);
    return res.status(401).json({ error: 'Sesión no válida o expirada' });
  }

  req.user = user;
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Autenticación requerida' });
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Permisos insuficientes' });
  }
  return next();
}

module.exports = {
  COOKIE_NAME,
  clearSession,
  issueSession,
  publicUser,
  requireAuth,
  requireAdmin,
};
