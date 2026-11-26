const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'El correo no es válido'],
    },
    passwordHash: { type: String, required: true, select: false },
    nombre: { type: String, required: true, trim: true, maxlength: 100 },
    role: {
      type: String,
      enum: ['customer', 'admin'],
      required: true,
      default: 'customer',
    },
  },
  { timestamps: true },
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
