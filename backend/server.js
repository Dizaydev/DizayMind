const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const helmet = require('helmet');
const Product = require('./models/product.model');

const app = express();
const allowedOrigins = (process.env.FRONTEND_ORIGINS || 'http://localhost:4200')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    // Permite solicitudes sin Origin (p. ej. scripts PowerShell y comprobaciones de salud).
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origen no permitido por CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, db: mongoose.connection.readyState === 1 });
});

// Catálogo público: los productos inactivos no se exponen.
app.get('/api/products', async (req, res, next) => {
  try {
    const filter = { active: true };
    for (const field of ['category', 'drop']) {
      const value = req.query[field];
      if (typeof value === 'string' && value.trim()) {
        filter[field] = value.trim();
      }
    }

    const products = await Product.find(filter).sort({ name: 1, slug: 1 }).lean();
    res.json(products);
  } catch (error) {
    next(error);
  }
});

app.get('/api/products/:slug', async (req, res, next) => {
  try {
    const slug = req.params.slug.trim().toLowerCase();
    const product = await Product.findOne({ slug, active: true }).lean();
    if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
    return res.json(product);
  } catch (error) {
    return next(error);
  }
});

app.use((error, req, res, _next) => {
  if (error.message === 'Origen no permitido por CORS') {
    return res.status(403).json({ error: 'Origen no permitido' });
  }
  console.error(error);
  return res.status(500).json({ error: 'Error interno del servidor' });
});

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Falta MONGODB_URI en backend/.env');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  await Product.init();
  console.log('MongoDB conectado; índices de productos listos');

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => console.log(`API en http://localhost:${port}`));
}

start().catch((error) => {
  console.error('No se pudo iniciar la API:', error.message);
  process.exitCode = 1;
});
