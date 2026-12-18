import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

const CURRENT_YEAR = new Date().getFullYear();

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [1, 'name must be at least 1 character'],
      maxlength: [100, 'name must be at most 100 characters'],
    },
    born: {
      type: Number,
      min: [1000, 'born must be between 1000 and the current year'],
      max: [CURRENT_YEAR, 'born must be between 1000 and the current year'],
      validate: {
        validator: (value) => value === undefined || value === null || Number.isInteger(value),
        message: 'born must be an integer',
      },
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: { transform: toJSONTransform },
  }
);

authorSchema.index(
  { name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

export const Author = mongoose.model('Author', authorSchema);
