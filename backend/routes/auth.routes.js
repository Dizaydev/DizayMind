const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/user.model');
const {
  clearSession,
  issueSession,
  publicUser,
  requireAuth,
} = require('../middleware/auth.middleware');

const router = express.Router();
const SALT_ROUNDS = 12;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Intenta de nuevo más tarde.' },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados registros. Intenta de nuevo más tarde.' },
});

function validateCredentials(body, { requireName = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Se requiere un objeto JSON' };
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';

  if (!emailPattern.test(email) || email.length > 254) {
    return { error: 'Ingresa un correo electrónico válido' };
  }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return { error: 'La contraseña debe tener al menos 8 caracteres y no exceder 72 bytes' };
  }
  if (requireName && (!nombre || nombre.length > 100)) {
    return { error: 'El nombre es obligatorio y no debe exceder 100 caracteres' };
  }

  return { email, password, nombre };
}

router.post('/register', registerLimiter, async (req, res, next) => {
  try {
    const input = validateCredentials(req.body, { requireName: true });
    if (input.error) return res.status(400).json({ error: input.error });

    const existing = await User.exists({ email: input.email });
    if (existing) return res.status(409).json({ error: 'No fue posible crear la cuenta con esos datos' });

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
    // No se copia role del body: todo registro público es customer.
    const user = await User.create({
      email: input.email,
      passwordHash,
      nombre: input.nombre,
      role: 'customer',
    });
    issueSession(res, user._id);
    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const input = validateCredentials(req.body);
    if (input.error) return res.status(400).json({ error: input.error });

    const user = await User.findOne({ email: input.email }).select('+passwordHash');
    const matches = user
      ? await bcrypt.compare(input.password, user.passwordHash)
      : false;
    if (!matches) {
      return res.status(401).json({ error: 'correo o contraseña incorrectos' });
    }

    issueSession(res, user._id);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', (req, res) => {
  clearSession(res);
  return res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: publicUser(req.user) });
});

module.exports = router;
