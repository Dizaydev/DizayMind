const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('../models/user.model');

const emailArgument = process.argv[2];
const removeAdmin = process.argv.includes('--quitar-admin');
const passwordArgumentIndex = process.argv.indexOf('--password');
const passwordFromArgument = passwordArgumentIndex >= 0
  ? process.argv[passwordArgumentIndex + 1]
  : undefined;
const password = passwordFromArgument || process.env.ADMIN_PASSWORD;

async function main() {
  const email = typeof emailArgument === 'string' ? emailArgument.trim().toLowerCase() : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Uso: node scripts/crear-admin.js correo@ejemplo.com [--quitar-admin] [--password <contraseña>]');
  }
  if (!process.env.MONGODB_URI) throw new Error('Falta MONGODB_URI en backend/.env');

  await mongoose.connect(process.env.MONGODB_URI);
  await User.init();

  const user = await User.findOne({ email }).select('+passwordHash');
  if (removeAdmin) {
    if (!user) {
      console.log(`No existe una cuenta para ${email}; no se realizaron cambios.`);
      return;
    }
    user.role = 'customer';
    await user.save();
    console.log(`Se quitó el rol admin a ${email}.`);
    return;
  }

  if (user) {
    user.role = 'admin';
    await user.save();
    console.log(`La cuenta ${email} ahora tiene rol admin.`);
    return;
  }

  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('La cuenta no existe. Para crearla, proporciona ADMIN_PASSWORD o --password con una contraseña válida (8 caracteres mínimo).');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const nombre = process.env.ADMIN_NAME?.trim() || email.split('@')[0];
  await User.create({ email, passwordHash, nombre, role: 'admin' });
  console.log(`Se creó la cuenta admin ${email}.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
