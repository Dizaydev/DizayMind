const mongoose = require('mongoose');

const sizeSchema = new mongoose.Schema(
  {
    size: { type: String, required: true, trim: true },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'El stock debe ser un número entero',
      },
    },
  },
  { _id: false },
);

const variantSchema = new mongoose.Schema(
  {
    color: { type: String, required: true, trim: true },
    hex: { type: String, required: true, trim: true },
    images: {
      type: [{ type: String, trim: true }],
      default: undefined,
    },
    sizes: {
      type: [sizeSchema],
      required: true,
      validate: [
        {
          validator(sizes) {
            const normalized = sizes.map((entry) => String(entry.size ?? '').trim().toLocaleLowerCase());
            return normalized.length === new Set(normalized).size;
          },
          message: 'No se puede repetir una talla dentro de la misma variante',
        },
      ],
    },
  },
  { _id: false },
);

const productSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    category: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    details: { type: [{ type: String, trim: true }], default: [] },
    materials: { type: String, required: true, trim: true },
    variants: { type: [variantSchema], required: true },
    gallery: { type: [{ type: String, trim: true }], default: [] },
    drop: { type: String, required: true, trim: true },
    active: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
);

productSchema.index({ category: 1 });
productSchema.index({ drop: 1 });
productSchema.index({ active: 1 });

module.exports = mongoose.models.Product || mongoose.model('Product', productSchema);
