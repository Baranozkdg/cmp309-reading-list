import mongoose from 'mongoose';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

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
    year: 1937,
    genre: 'fantasy',
    read: true,
    rating: 5,
    tags: ['classic', 'fantasy', 'adventure'],
  },
  {
    title: 'The Fellowship of the Ring',
    authorName: 'J. R. R. Tolkien',
    year: 1954,
    genre: 'fantasy',
    read: true,
    rating: 5,
    tags: ['classic', 'fantasy'],
  },
  {
    title: "Harry Potter and the Philosopher's Stone",
    authorName: 'J. K. Rowling',
    year: 1997,
    genre: 'fantasy',
    read: true,
    rating: 4,
    tags: ['magic', 'young-adult'],
  },
  {
    title: 'The Casual Vacancy',
    authorName: 'J. K. Rowling',
    year: 2012,
    genre: 'fiction',
    read: false,
    rating: null,
    tags: [],
  },
  {
    title: 'Dune',
    authorName: 'Frank Herbert',
    year: 1965,
    genre: 'science',
    read: true,
    rating: 4,
    tags: ['classic', 'science-fiction'],
  },
  {
    title: 'Children of Dune',
    authorName: 'Frank Herbert',
    year: 1976,
    genre: 'science',
    read: false,
    rating: null,
    tags: [],
  },
  {
    title: '1984',
    authorName: 'George Orwell',
    year: 1949,
    genre: 'fiction',
    read: true,
    rating: 3,
    tags: ['dystopia'],
  },
  {
    title: 'Animal Farm',
    authorName: 'George Orwell',
    year: 1945,
    genre: 'fiction',
    read: false,
    rating: null,
    tags: [],
  },
];

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([Author.init(), Book.init()]);

    await Promise.all([Author.deleteMany({}), Book.deleteMany({})]);

    const insertedAuthors = await Author.insertMany(authorsSeed);
    const authorIdByName = new Map(
      insertedAuthors.map((author) => [author.name, author._id])
    );

    const books = booksSeed.map(({ authorName, ...book }) => ({
      ...book,
      author: authorIdByName.get(authorName),
    }));
    await Book.insertMany(books);

    console.log(
      `Seed completed: ${insertedAuthors.length} authors and ${books.length} books inserted.`
    );
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
