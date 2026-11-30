const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const Product = require('./models/product.model');
const Promo = require('./models/promo.model');
const rateLimit = require('express-rate-limit');
const { callLLM } = require('./services/llm.service');
const User = require('./models/user.model');
const authRoutes = require('./routes/auth.routes');
const { requireAuth, requireAdmin } = require('./middleware/auth.middleware');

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
app.use(cookieParser());

app.use('/api/auth', authRoutes);

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Has enviado muchos mensajes. Espera un minuto y vuelve a intentarlo.' },
});

app.post('/api/chat', chatLimiter, async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > 300) {
    return res.status(400).json({ error: 'Escribe un mensaje de máximo 300 caracteres.' });
  }
  try {
    const now = new Date();
    const [products, promos] = await Promise.all([
      Product.find({ active: true }).select('name category price variants.color variants.sizes.size variants.sizes.stock').lean(),
      Promo.find({ activa: true, fechaInicio: { $lte: now }, fechaFin: { $gte: now } })
        .select('titulo descripcion fechaInicio fechaFin').lean(),
    ]);
    const context = JSON.stringify({
      productos: products.map(({ name, category, price, variants }) => ({
        nombre: name, categoria: category, precio: price,
        variantes: variants.map(({ color, sizes }) => ({
          color, tallas: sizes.map(({ size, stock }) => ({ talla: size, stockDisponible: stock })),
        })),
      })),
      promociones: promos.map(({ titulo, descripcion, fechaInicio, fechaFin }) => ({ titulo, descripcion, fechaInicio, fechaFin })),
    });
    const history = Array.isArray(req.body.history) ? req.body.history.slice(-6)
      .filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string')
      .map((item) => ({ role: item.role, content: item.content.slice(0, 1000) })) : [];
    const reply = await callLLM([
      {
        role: 'system',
        content: `Eres el asistente de compras de Dizay Mind, marca de ropa streetwear con drops inspirados en anime. Ayudas con tallas y promos; no inventes productos, precios, tallas ni promos; usa solo el contexto dado; responde corto (máximo 3 oraciones) y en español, tono amigable streetwear. Responde siempre en texto plano, sin markdown, sin asteriscos ni listas con símbolos. Si no sabes algo, dilo. Para recomendar talla pide altura, peso y preferencia holgada o ajustada; la recomendación es orientativa. No solicites datos personales. Contexto actual de catálogo y promos: ${context}`,
      },
      ...history,
      { role: 'user', content: message },
    ]);
    return res.json({ reply });
  } catch (error) {
    console.error('Fallo en /api/chat:', error.message);
    return res.status(503).json({ error: 'Uy, ahora no puedo responder. Inténtalo de nuevo en un momento.' });
  }
});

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

// Administración: incluye productos activos e inactivos y requiere autorización del backend.
app.get('/api/admin/products', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const products = await Product.find({}).sort({ name: 1, slug: 1 }).lean();
    return res.json(products);
  } catch (error) {
    return next(error);
  }
});

function productInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    const error = new Error('El cuerpo debe ser un objeto JSON');
    error.status = 400;
    throw error;
  }

  // Solo se aceptan campos del modelo. Campos internos como _id, role o timestamps se ignoran.
  const allowed = [
    'slug', 'name', 'price', 'category', 'description', 'details',
    'materials', 'variants', 'gallery', 'drop', 'active',
  ];
  return Object.fromEntries(
    allowed.filter((key) => Object.hasOwn(body, key)).map((key) => [key, body[key]]),
  );
}

app.post('/api/products', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const product = new Product(productInput(req.body));
    await product.save();
    return res.status(201).json(product);
  } catch (error) {
    return next(error);
  }
});

app.put('/api/products/:slug', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const slug = req.params.slug.trim().toLowerCase();
    const input = productInput(req.body);
    const requiredFields = [
      'slug', 'name', 'price', 'category', 'description', 'details',
      'materials', 'variants', 'gallery', 'drop', 'active',
    ];
    const missingFields = requiredFields.filter((field) => !Object.hasOwn(input, field));
    if (missingFields.length) {
      return res.status(400).json({
        error: 'El PUT requiere el producto completo',
        details: `Faltan campos: ${missingFields.join(', ')}`,
      });
    }

    const product = await Product.findOne({ slug });
    if (!product) return res.status(404).json({ error: 'Producto no encontrado' });

    product.set(input);
    // save() ejecuta todos los validadores del esquema, incluidas las tallas y el stock.
    await product.save();
    return res.json(product);
  } catch (error) {
    return next(error);
  }
});

app.delete('/api/products/:slug', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const slug = req.params.slug.trim().toLowerCase();
    const product = await Product.findOneAndDelete({ slug });
    if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

app.use((error, req, res, _next) => {
  if (error.message === 'Origen no permitido por CORS') {
    return res.status(403).json({ error: 'Origen no permitido' });
  }
  if (error.code === 11000) {
    return res.status(409).json({ error: 'Ya existe un registro con esos datos' });
  }
  if (error.name === 'ValidationError' || error.name === 'CastError' || error.status === 400) {
    return res.status(400).json({ error: 'Datos inválidos', details: error.message });
  }
  console.error(error);
  return res.status(500).json({ error: 'Error interno del servidor' });
});

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Falta MONGODB_URI en backend/.env');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET es obligatorio y debe tener al menos 32 caracteres');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  await Product.init();
  await User.init();
  await Promo.init();
  console.log('MongoDB conectado; índices de productos y usuarios listos');

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => console.log(`API en http://localhost:${port}`));
}

start().catch((error) => {
  console.error('No se pudo iniciar la API:', error.message);
  process.exitCode = 1;
});
