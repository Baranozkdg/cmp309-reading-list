import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];
const CURRENT_YEAR = new Date().getFullYear();

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [1, 'title must be at least 1 character'],
      maxlength: [100, 'title must be at most 100 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'author is required'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'owner is required'],
    },
    year: {
      type: Number,
      required: [true, 'year is required'],
      min: [1000, 'year must be between 1000 and the current year'],
      max: [CURRENT_YEAR, 'year must be between 1000 and the current year'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'year must be an integer',
      },
    },
    genre: {
      type: String,
      enum: { values: GENRES, message: `genre must be one of: ${GENRES.join(', ')}` },
      default: 'other',
    },
    read: {
      type: Boolean,
      default: false,
    },
    rating: {
      type: Number,
      default: null,
      validate: [
        {
          validator: (value) =>
            value === null || value === undefined || (Number.isInteger(value) && value >= 1 && value <= 5),
          message: 'rating must be an integer from 1 to 5 or null',
        },
        {
          validator: function ratingRequiresRead(value) {
            if (value === null || value === undefined) {
              return true;
            }
            return this.read === true;
          },
          message: 'rating is allowed only when read is true',
        },
      ],
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minlength: [1, 'tag must be at least 1 character'],
          maxlength: [20, 'tag must be at most 20 characters'],
        },
      ],
      default: () => [],
      validate: {
        validator: (tags) => Array.isArray(tags) && tags.length <= 5,
        message: 'tags may contain at most 5 items',
      },
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: { transform: toJSONTransform },
  }
);

// Per-owner uniqueness: the same title + author (case-insensitive) may exist for different
// users, but not twice for the same owner.
bookSchema.index(
  { owner: 1, author: 1, title: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

export const Book = mongoose.model('Book', bookSchema);
