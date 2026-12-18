import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true,
      validate: {
        validator: (value) => EMAIL_REGEX.test(value),
        message: 'email must be a valid email address',
      },
    },
    passwordHash: {
      type: String,
      required: [true, 'passwordHash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: { values: ['user', 'admin'], message: 'role must be user or admin' },
      default: 'user',
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: { transform: toJSONTransform },
  }
);

userSchema.index({ email: 1 }, { unique: true });

export const User = mongoose.model('User', userSchema);
