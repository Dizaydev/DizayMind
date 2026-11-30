const mongoose = require('mongoose');

const promoSchema = new mongoose.Schema({
  titulo: { type: String, required: true, trim: true },
  descripcion: { type: String, required: true, trim: true },
  activa: { type: Boolean, required: true, default: true },
  fechaInicio: { type: Date, required: true },
  fechaFin: { type: Date, required: true },
}, { timestamps: true });

promoSchema.index({ activa:  1, fechaInicio: 1, fechaFin: 1 });
module.exports = mongoose.models.Promo || mongoose.model('Promo', promoSchema);
