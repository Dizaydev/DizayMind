const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const Product = require('../models/product.model');

const INITIAL_STOCK_PER_SIZE = 10;
const products = [
  {
    slug: 'playera-gris-claro',
    drop: 'Drop 01',
    name: 'Playera boxy lavada',
    price: 549,
    category: 'Playeras',
    description: 'Playera oversize con lavado vintage y estampado Dizay Mind.',
    details: ['Corte oversize', 'Cuello redondo', 'Estampado Dizay Mind'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{
      color: 'Gris claro',
      hex: '#cfcfcf',
      sizes: ['CH', 'M', 'G', 'XG'].map((size) => ({ size, stock: INITIAL_STOCK_PER_SIZE })),
    }],
    gallery: ['/products/playera-gris-claro.webp'],
    active: true,
  },
  {
    slug: 'playera-gris-oscuro',
    drop: 'Drop 01',
    name: 'Playera boxy lavada',
    price: 549,
    category: 'Playeras',
    description: 'Playera oversize con lavado vintage y estampado Dizay Mind.',
    details: ['Corte oversize', 'Cuello redondo', 'Estampado Dizay Mind'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{
      color: 'Gris oscuro',
      hex: '#4a4a4a',
      sizes: ['CH', 'M', 'G', 'XG'].map((size) => ({ size, stock: INITIAL_STOCK_PER_SIZE })),
    }],
    gallery: ['/products/playera-gris-oscuro.webp'],
    active: true,
  },
  {
    slug: 'sudadera-gris-rosa',
    drop: 'Drop 01',
    name: 'Sudadera zip con pelo',
    price: 999,
    category: 'Sudaderas',
    description: 'Sudadera con cierre y capucha con borde de pelo.',
    details: ['Cierre frontal', 'Capucha con borde de pelo', 'Bolsillo canguro'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{
      color: 'Gris y rosa',
      hex: '#cfcfcf',
      sizes: ['CH', 'M', 'G', 'XG'].map((size) => ({ size, stock: INITIAL_STOCK_PER_SIZE })),
    }],
    gallery: ['/products/sudadera-gris-rosa.webp'],
    active: true,
  },
  {
    slug: 'sudadera-gris-oscuro-rojo',
    drop: 'Drop 01',
    name: 'Sudadera zip con pelo',
    price: 999,
    category: 'Sudaderas',
    description: 'Sudadera con cierre y capucha con borde de pelo.',
    details: ['Cierre frontal', 'Capucha con borde de pelo', 'Bolsillo canguro'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{
      color: 'Gris oscuro y rojo',
      hex: '#4a4a4a',
      sizes: ['CH', 'M', 'G', 'XG'].map((size) => ({ size, stock: INITIAL_STOCK_PER_SIZE })),
    }],
    gallery: ['/products/sudadera-gris-oscuro-rojo.webp'],
    active: true,
  },
  {
    slug: 'pantalon-negro-rosa',
    drop: 'Drop 01',
    name: 'Pantalón baggy con franjas',
    price: 899,
    category: 'Pantalones',
    description: 'Pantalón baggy de mezclilla con franjas laterales.',
    details: ['Corte baggy', 'Franjas laterales', 'Costura en rodillas'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{
      color: 'Negro',
      hex: '#1a1a1a',
      sizes: ['CH', 'M', 'G', 'XG'].map((size) => ({ size, stock: INITIAL_STOCK_PER_SIZE })),
    }],
    gallery: ['/products/pantalon-negro-rosa.webp'],
    active: true,
  },
  {
    slug: 'pantalon-gris-rosa',
    drop: 'Drop 01',
    name: 'Pantalón baggy con franjas',
    price: 899,
    category: 'Pantalones',
    description: 'Pantalón baggy de mezclilla con franjas laterales.',
    details: ['Corte baggy', 'Franjas laterales', 'Costura en rodillas'],
    materials: 'Material y cuidado: lavar del revés con agua fría.',
    variants: [{
      color: 'Gris',
      hex: '#bdbdbd',
      sizes: ['CH', 'M', 'G', 'XG'].map((size) => ({ size, stock: INITIAL_STOCK_PER_SIZE })),
    }],
    gallery: ['/products/pantalon-gris-rosa.webp'],
    active: true,
  },
];

async function seed() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Falta MONGODB_URI en backend/.env');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  await Product.init();

  for (const product of products) {
    const now = new Date();
    await Product.updateOne(
      { slug: product.slug },
      { $setOnInsert: { ...product, createdAt: now, updatedAt: now } },
      {
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
        // Evita que Mongoose actualice updatedAt en productos ya existentes.
        timestamps: false,
      },
    );
  }

  console.log(`Seed completado: ${products.length} productos procesados (sin sobrescribir los existentes).`);
}

seed()
  .catch((error) => {
    console.error('No se pudo cargar el seed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
