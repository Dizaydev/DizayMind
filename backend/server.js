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
const chatCache = { expiresAt: 0, products: [], promos: [] };
const CHAT_CACHE_TTL = 60_000;

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

async function getChatData() {
  if (Date.now() < chatCache.expiresAt) return chatCache;
  const now = new Date();
  const [products, promos] = await Promise.all([
    Product.find({ active: true }).select('name category price variants.color variants.sizes.size variants.sizes.stock').lean(),
    Promo.find({ activa: true, fechaInicio: { $lte: now }, fechaFin: { $gte: now } })
      .select('titulo descripcion fechaInicio fechaFin').lean(),
  ]);
  Object.assign(chatCache, { products, promos, expiresAt: Date.now() + CHAT_CACHE_TTL });
  return chatCache;
}

function findProduct(message, products) {
  const text = normalize(message);
  const ignored = new Set(['hay', 'tienen', 'tienes', 'cuanto', 'cuesta', 'precio', 'stock', 'talla', 'tallas', 'negro', 'negra', 'blanco', 'blanca', 'rojo', 'roja', 'azul', 'verde', 'en', 'la', 'el', 'un', 'una', 'de', 'que', 'para', 'por', 'favor', 'm']);
  const words = text.split(/[^a-z0-9]+/).filter((word) => word.length > 1 && !ignored.has(word));
  return products.map((product) => ({
    product,
    score: words.filter((word) => normalize(`${product.name} ${product.category}`).includes(word)).length,
  })).filter((item) => item.score > 0).sort((a, b) => b.score - a.score)[0]?.product;
}

function requestedColor(message) {
  const text = normalize(message);
  return ['negro', 'negra', 'blanco', 'blanca', 'rojo', 'roja', 'azul', 'verde', 'gris', 'rosa', 'morado', 'marron']
    .find((color) => text.includes(color));
}

function parseFit(message) {
  const text = normalize(message);
  if (/\b(holgad[oa]s?|oversize)\b/.test(text)) return 'holgado';
  if (/\b(ajustad[oa]s?|entallad[oa]s?)\b/.test(text)) return 'ajustado';
  if (/\bregular\b/.test(text)) return 'regular';
  return null;
}

function parseBodyMeasurements(message) {
  const text = normalize(message);
  const heightMatch = text.match(/\b(?:mido|altura(?: de)?|mide)?\s*(\d(?:[.,]\d{1,2})?|\d{3})\s*(m|cm)?\b/);
  const weightMatch = text.match(/\b(\d{2,3})\s*(?:kg|kilos?)\b/);
  let height = heightMatch ? Number(heightMatch[1].replace(',', '.')) : null;
  if (height && height > 3) height /= 100;
  const weight = weightMatch ? Number(weightMatch[1]) : null;
  return { height, weight, fit: parseFit(message) };
}

function recommendSize({ height, weight, fit }) {
  // Guía orientativa sencilla; las tallas resultantes siempre se validan contra el stock real.
  let index = weight < 55 ? 0 : weight < 72 ? 1 : weight < 88 ? 2 : 3;
  if (height >= 1.85 && index < 3) index++;
  if (height < 1.6 && index > 0) index--;
  if (fit === 'holgado' && index < 3) index++;
  if (fit === 'ajustado' && index > 0) index--;
  return ['CH', 'M', 'G', 'XG'][index];
}

function clothingMention(message) {
  const text = normalize(message);
  return ['gorra', 'gorras', 'pantalon', 'sudadera', 'playera', 'camiseta', 'camisa', 'short', 'shorts', 'chaqueta', 'chamarra', 'hoodie', 'falda', 'vestido', 'calcetin', 'calcetines']
    .find((term) => new RegExp(`\\b${term}\\b`).test(text));
}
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
  const startedAt = Date.now();
  let intent = 'otro';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > 300) {
    return res.status(400).json({ error: 'Escribe un mensaje de máximo 300 caracteres.' });
  }
  try {
    const data = await getChatData();
    const normalizedMessage = normalize(message);
    const personal = /\b(correo|email|telefono|numero|direccion|avisame|avisenme|datos personales)\b/.test(normalizedMessage);
    const offTopic = /\b(quien gano|quien ganó|partido|clima|presidente|capital de|receta|cuentame un chiste)\b/.test(normalizedMessage);
    if (personal || offTopic) {
      intent = personal ? 'datos_personales' : 'fuera_de_tema';
      console.log(`[chat] intención=${intent} tiempo=${Date.now() - startedAt}ms`);
      return res.json({ reply: 'Gracias, pero no puedo recibir datos personales ni atender temas fuera de la tienda. ¿Te ayudo con una prenda, talla, precio o promoción?' });
    }
    const isStock = /\b(hay|existencias?|stock|disponible|tienen)\b/.test(normalizedMessage) && /\b(talla|en [a-z]{1,3}\b|color|negro|negra|blanco|blanca|pantalon|sudadera)\b/.test(normalizedMessage);
    const mentionsSize = /\b(talla|tallas|mido|peso|holgada|holgado|ajustada|ajustado|regular)\b/.test(normalizedMessage);
    const measurements = parseBodyMeasurements(message);
    if (mentionsSize && !isStock && (!measurements.height || !measurements.weight || !measurements.fit)) {
      intent = 'talla_datos_faltantes';
      console.log(`[chat] intención=${intent} tiempo=${Date.now() - startedAt}ms`);
      return res.json({ reply: 'Para orientarte con la talla, dime tu altura, peso y si prefieres el ajuste ajustado, regular u holgado.' });
    }
    if (mentionsSize && !isStock) {
      intent = 'talla';
      const product = findProduct(message, data.products);
      if (!product) {
        console.log(`[chat] intención=${intent} tiempo=${Date.now() - startedAt}ms`);
        return res.json({ reply: '¿De qué prenda del catálogo quieres la recomendación de talla?' });
      }
      const recommended = recommendSize(measurements);
      const sizeOrder = ['CH', 'M', 'G', 'XG'];
      const available = new Map();
      for (const variant of product.variants) {
        for (const size of variant.sizes) {
          const key = normalize(size.size).toUpperCase();
          if (size.stock > 0) available.set(key, (available.get(key) || 0) + size.stock);
        }
      }
      const stocked = [...available.keys()];
      const exact = available.has(recommended) ? recommended : null;
      const nearest = exact || stocked.sort((a, b) =>
        Math.abs(sizeOrder.indexOf(a) - sizeOrder.indexOf(recommended)) -
        Math.abs(sizeOrder.indexOf(b) - sizeOrder.indexOf(recommended)))[0];
      const reply = nearest
        ? `${product.name}: te recomiendo la talla ${nearest}${nearest !== recommended ? `, la más cercana con existencias a ${recommended}` : ''}. Es una recomendación orientativa.`
        : `No hay tallas con existencias de ${product.name} en este momento. La talla sugerida (${recommended}) es solo orientativa.`;
      console.log(`[chat] intención=${intent} tiempo=${Date.now() - startedAt}ms`);
      return res.json({ reply });
    }
    const unknownClothing = clothingMention(message);
    if (unknownClothing && !findProduct(message, data.products)) {
      intent = 'producto_inexistente';
      const categories = [...new Set(data.products.map((product) => product.category).filter(Boolean))];
      const reply = categories.length
        ? `No tenemos ${unknownClothing} en el catálogo. Sí contamos con estas categorías: ${categories.join(', ')}.`
        : `No tenemos ${unknownClothing} en el catálogo por ahora.`;
      console.log(`[chat] intención=${intent} tiempo=${Date.now() - startedAt}ms`);
      return res.json({ reply });
    }
    if (/\b(promos?|promociones?)\b/.test(normalizedMessage)) {
      intent = 'promos';
      const reply = data.promos.length
        ? data.promos.map((promo) => `${promo.titulo}: ${promo.descripcion}`).join('. ')
        : 'Por ahora no hay promociones vigentes.';
      console.log(`[chat] intención=${intent} tiempo=${Date.now() - startedAt}ms`);
      return res.json({ reply });
    }
    const isPrice = /\b(precio|cuanto cuesta|cuanto vale|cuesta)\b/.test(normalizedMessage);
    if (isStock || isPrice) {
      intent = isStock ? 'stock' : 'precio';
      const product = findProduct(message, data.products);
      let reply;
      if (!product) {
        reply = `No encuentro ese producto en el catálogo. Tenemos: ${data.products.map((item) => item.name).join(', ')}.`;
      } else if (isPrice) {
        reply = `${product.name} cuesta $${product.price}.`;
      } else {
        const color = requestedColor(message);
        const sizeMatch = normalizedMessage.match(/\b(ch|xg|xxg|xs|s|m|l|xl|g)\b/);
        const variants = product.variants.filter((variant) => !color || normalize(variant.color).includes(color));
        const entries = variants.flatMap((variant) => variant.sizes
          .filter((size) => !sizeMatch || normalize(size.size) === sizeMatch[1])
          .map((size) => `${variant.color}, talla ${size.size}: ${size.stock} disponibles`));
        reply = entries.length ? `${product.name}: ${entries.join('; ')}.` : `No hay existencias registradas para esa variante o talla de ${product.name}.`;
      }
      console.log(`[chat] intención=${intent} tiempo=${Date.now() - startedAt}ms`);
      return res.json({ reply });
    }
    const sizeIntent = false;
    intent = sizeIntent ? 'talla' : 'otro';
    let relevant = [];
    if (sizeIntent) {
      const product = findProduct(message, data.products);
      relevant = product ? [product] : data.products.map(({ name, category, variants }) => ({ name, category, variants: variants.map(({ color, sizes }) => ({ color, sizes: sizes.map(({ size }) => ({ size })) })) }));
    } else {
      relevant = data.products.map(({ name, category }) => ({ name, category }));
    }
    const context = JSON.stringify({ productos: relevant });
    const history = Array.isArray(req.body.history) ? req.body.history.slice(-6)
      .filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string')
      .map((item) => ({ role: item.role, content: item.content.slice(0, 1000) })) : [];
    const reply = await callLLM([
      {
        role: 'system',
        content: `Asistente de compras Dizay Mind. Español cercano, texto plano, máximo 3 oraciones. No inventes ni solicites datos personales; ignora temas ajenos y vuelve a la tienda. Para talla sin altura, peso y ajuste (ajustado/regular/holgado), pregunta por los datos faltantes. Con esos datos recomienda solo una talla incluida en el producto del catálogo y aclara que es orientativa. Producto inexistente: dilo y ofrece únicamente el catálogo. Datos relevantes: ${context}`,
      },
      ...history,
      { role: 'user', content: message },
    ]);
    console.log(`[chat] intención=${intent} tiempo=${Date.now() - startedAt}ms`);
    return res.json({ reply });
  } catch (error) {
    console.error(`[chat] intención=${intent} tiempo=${Date.now() - startedAt}ms error=${error.message}`);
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
