import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { User } from './models/User.js';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const SEED_PASSWORD = process.env.SEED_PASSWORD;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@example.com').trim().toLowerCase();

const usersSeed = [
  { email: 'reader1@example.com', role: 'user' },
  { email: 'reader2@example.com', role: 'user' },
  { email: ADMIN_EMAIL, role: 'admin' },
];

const authorsSeed = [
  { name: 'J. R. R. Tolkien', born: 1892 },
  { name: 'J. K. Rowling', born: 1965 },
  { name: 'Frank Herbert', born: 1920 },
  { name: 'George Orwell', born: 1903 },
];

const booksSeed = [
  {
    title: 'The Hobbit',
    authorName: 'J. R. R. Tolkien',
    ownerEmail: 'reader1@example.com',
    year: 1937,
    genre: 'fantasy',
    read: true,
    rating: 5,
    tags: ['classic', 'fantasy', 'adventure'],
  },
  {
    title: 'The Fellowship of the Ring',
    authorName: 'J. R. R. Tolkien',
    ownerEmail: 'reader1@example.com',
    year: 1954,
    genre: 'fantasy',
    read: true,
    rating: 5,
    tags: ['classic', 'fantasy'],
  },
  {
    title: 'Dune',
    authorName: 'Frank Herbert',
    ownerEmail: 'reader1@example.com',
    year: 1965,
    genre: 'science',
    read: true,
    rating: 4,
    tags: ['classic', 'science-fiction'],
  },
  {
    title: '1984',
    authorName: 'George Orwell',
    ownerEmail: 'reader1@example.com',
    year: 1949,
    genre: 'fiction',
    read: true,
    rating: 3,
    tags: ['dystopia'],
  },
  {
    title: 'Animal Farm',
    authorName: 'George Orwell',
    ownerEmail: 'reader1@example.com',
    year: 1945,
    genre: 'fiction',
    read: false,
    rating: null,
    tags: [],
  },
  {
    title: "Harry Potter and the Philosopher's Stone",
    authorName: 'J. K. Rowling',
    ownerEmail: 'reader2@example.com',
    year: 1997,
    genre: 'fantasy',
    read: true,
    rating: 4,
    tags: ['magic', 'young-adult'],
  },
  {
    title: 'The Casual Vacancy',
    authorName: 'J. K. Rowling',
    ownerEmail: 'reader2@example.com',
    year: 2012,
    genre: 'fiction',
    read: false,
    rating: null,
    tags: [],
  },
  {
    title: 'Children of Dune',
    authorName: 'Frank Herbert',
    ownerEmail: 'reader2@example.com',
    year: 1976,
    genre: 'science',
    read: false,
    rating: null,
    tags: [],
  },
];

async function seed() {
  if (!SEED_PASSWORD) {
    console.error('SEED_PASSWORD environment variable is required to run the seed script.');
    process.exitCode = 1;
    return;
  }
  if (SEED_PASSWORD.length < 8) {
    console.error('SEED_PASSWORD must be at least 8 characters long.');
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([User.init(), Author.init(), Book.init()]);

    await Promise.all([Book.deleteMany({}), Author.deleteMany({}), User.deleteMany({})]);

    const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);
    const insertedUsers = await User.insertMany(
      usersSeed.map((user) => ({ ...user, passwordHash }))
    );
    const userIdByEmail = new Map(insertedUsers.map((user) => [user.email, user._id]));

    const insertedAuthors = await Author.insertMany(authorsSeed);
    const authorIdByName = new Map(insertedAuthors.map((author) => [author.name, author._id]));

    const books = booksSeed.map(({ authorName, ownerEmail, ...book }) => ({
      ...book,
      author: authorIdByName.get(authorName),
      owner: userIdByEmail.get(ownerEmail),
    }));
    await Book.insertMany(books);

    console.log(
      `Seed completed: ${insertedUsers.length} users, ${insertedAuthors.length} authors, ${books.length} books inserted.`
    );
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
