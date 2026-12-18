const SEED_BOOKS = [
  { id: 1, title: 'The Hobbit', author: 'J. R. R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 5 },
  { id: 2, title: 'Harry Potter and the Philosopher\'s Stone', author: 'J. K. Rowling', year: 1997, genre: 'fantasy', read: true, rating: 4 },
  { id: 3, title: 'The Name of the Wind', author: 'Patrick Rothfuss', year: 2007, genre: 'fantasy', read: false, rating: null },
  { id: 4, title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'science', read: true, rating: 4 },
  { id: 5, title: '1984', author: 'George Orwell', year: 1949, genre: 'fiction', read: true, rating: 3 },
  { id: 6, title: 'To Kill a Mockingbird', author: 'Harper Lee', year: 1960, genre: 'fiction', read: false, rating: null },
];

let books = SEED_BOOKS.map((book) => ({ ...book }));
let nextId = 7;

function wait(ms = 5) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sameTitleAndAuthor(firstTitle, firstAuthor, secondTitle, secondAuthor) {
  return (
    firstTitle.trim().toLowerCase() === secondTitle.trim().toLowerCase() &&
    firstAuthor.trim().toLowerCase() === secondAuthor.trim().toLowerCase()
  );
}

function hasDuplicate(title, author, ignoredId = null) {
  return books.some(
    (book) =>
      book.id !== ignoredId && sameTitleAndAuthor(book.title, book.author, title, author)
  );
}

export async function listBooks({ genre, read, q, sort, order, limit, page }) {
  await wait();

  let filtered = [...books];

  if (genre !== undefined) {
    filtered = filtered.filter((book) => book.genre === genre);
  }
  if (read !== undefined) {
    filtered = filtered.filter((book) => book.read === read);
  }
  if (q !== undefined && q !== '') {
    const needle = q.toLowerCase();
    filtered = filtered.filter(
      (book) =>
        book.title.toLowerCase().includes(needle) ||
        book.author.toLowerCase().includes(needle)
    );
  }

  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'rating') {
      if (a.rating === null && b.rating === null) {
        return a.id - b.id;
      }
      if (a.rating === null) {
        return 1;
      }
      if (b.rating === null) {
        return -1;
      }
      const difference = order === 'desc' ? b.rating - a.rating : a.rating - b.rating;
      return difference !== 0 ? difference : a.id - b.id;
    }

    let comparison;
    if (sort === 'year' || sort === 'id') {
      comparison = a[sort] - b[sort];
    } else {
      comparison = String(a[sort]).localeCompare(String(b[sort]), 'en', { sensitivity: 'base' });
    }

    if (comparison === 0) {
      comparison = a.id - b.id;
    }
    return order === 'desc' ? -comparison : comparison;
  });

  const start = (page - 1) * limit;
  return sorted.slice(start, start + limit).map((book) => ({ ...book }));
}

export async function getBookById(id) {
  await wait();
  const book = books.find((item) => item.id === id);
  return book ? { ...book } : null;
}

export async function createBook(bookData) {
  await wait();
  if (hasDuplicate(bookData.title, bookData.author)) {
    return { conflict: true };
  }
  const book = { id: nextId, ...bookData };
  nextId += 1;
  books = [...books, book];
  return { conflict: false, book: { ...book } };
}

export async function replaceBook(id, bookData) {
  await wait();
  const index = books.findIndex((item) => item.id === id);
  if (index === -1) {
    return { notFound: true };
  }
  if (hasDuplicate(bookData.title, bookData.author, id)) {
    return { conflict: true };
  }
  const updated = { id, ...bookData };
  books = books.map((book, bookIndex) => (bookIndex === index ? updated : book));
  return { book: { ...updated } };
}

export async function deleteBook(id) {
  await wait();
  const exists = books.some((book) => book.id === id);
  if (!exists) {
    return false;
  }
  books = books.filter((book) => book.id !== id);
  return true;
}

export async function getStats() {
  await wait();
  const total = books.length;
  const read = books.filter((book) => book.read).length;
  const unread = total - read;
  const ratings = books.filter((book) => book.rating !== null).map((book) => book.rating);
  const averageRating =
    ratings.length === 0
      ? null
      : Math.round((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length) * 100) / 100;

  const byGenre = {};
  for (const book of books) {
    byGenre[book.genre] = (byGenre[book.genre] ?? 0) + 1;
  }

  return { total, read, unread, averageRating, byGenre };
}
