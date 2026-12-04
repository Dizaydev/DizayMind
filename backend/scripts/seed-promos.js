const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const Promo = require('../models/promo.model');

const now = new Date();
const promos = [
  {
    titulo: 'Dizay Mind: promo de evaluación vigente',
    descripcion: 'Envío gratis en compras desde $1,000 MXN.',
    activa: true,
    fechaInicio: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    fechaFin: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
  },
  {
    titulo: 'Promo de evaluación vencida',
    descripcion: 'Esta promoción vencida no debe aparecer en el chat.',
    activa: true,
    fechaInicio: new Date('2025-01-01T00:00:00.000Z'),
    fechaFin: new Date('2025-02-01T00:00:00.000Z'),
  },
  {
    titulo: 'Drop 01: envío gratis',
    descripcion: 'Envío gratis en compras a partir de $1,500 MXN.',
    activa: true,
    fechaInicio: new Date('2026-01-01T00:00:00.000Z'),
    fechaFin: new Date('2027-01-01T00:00:00.000Z'),
  },
  {
    titulo: 'Drop 01: 10% de descuento',
    descripcion: '10% de descuento en sudaderas del Drop 01.',
    activa: true,
    fechaInicio: new Date('2026-01-01T00:00:00.000Z'),
    fechaFin: new Date('2027-01-01T00:00:00.000Z'),
  },
];

async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('Falta MONGODB_URI en backend/.env');
  await mongoose.connect(process.env.MONGODB_URI);
  await Promo.init();
  for (const promo of promos) {
    await Promo.updateOne({ titulo: promo.titulo }, { $setOnInsert: promo }, { upsert: true });
  }
  console.log(`Seed de promociones completado: ${promos.length} promociones procesadas.`);
}

seed()
  .catch((error) => { console.error('No se pudo cargar el seed:', error.message); process.exitCode = 1; })
  .finally(async () => mongoose.disconnect());
