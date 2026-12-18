import { useCallback, useEffect, useState } from 'react';
import {
  fetchBooks,
  fetchStats,
  createBook,
  updateBook,
  patchBook,
  deleteBook,
} from './api/books.js';
import Filters from './components/Filters.jsx';
import BookForm from './components/BookForm.jsx';
import BookList from './components/BookList.jsx';
import StatsPanel from './components/StatsPanel.jsx';

const DEFAULT_FILTERS = {
  q: '',
  genre: '',
  read: '',
  sort: 'title',
  order: 'asc',
};

export default function App() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [reloadKey, setReloadKey] = useState(0);
  const [books, setBooks] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);

  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(null);

  const [editingBook, setEditingBook] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadStats = useCallback(async () => {
    try {
      const data = await fetchStats();
      setStats(data);
      setStatsError(null);
    } catch (error) {
      setStatsError(error.message);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadBooks() {
      setListLoading(true);
      setListError(null);
      try {
        const params = {};
        if (filters.q.trim() !== '') params.q = filters.q.trim();
        if (filters.genre !== '') params.genre = filters.genre;
        if (filters.read !== '') params.read = filters.read;
        if (filters.sort !== '') params.sort = filters.sort;
        if (filters.order !== '') params.order = filters.order;

        const data = await fetchBooks(params, controller.signal);
        setBooks(data);
        setListLoading(false);
      } catch (error) {
        if (error.name === 'AbortError') {
          return;
        }
        setListError(error.message);
        setListLoading(false);
      }
    }

    loadBooks();
    return () => controller.abort();
  }, [filters, reloadKey]);

  async function refreshAfterChange() {
    setReloadKey((key) => key + 1);
    await loadStats();
  }

  async function handleFormSubmit(book) {
    setSubmitting(true);
    setFormError(null);
    setActionError(null);
    try {
      if (editingBook) {
        await updateBook(editingBook.id, book);
      } else {
        await createBook(book);
      }
      setEditingBook(null);
      await refreshAfterChange();
      return true;
    } catch (error) {
      setFormError(error.message);
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleRead(book) {
    setActionError(null);
    setBusyId(book.id);
    try {
      if (book.read) {
        await patchBook(book.id, { read: false, rating: null });
      } else {
        await patchBook(book.id, { read: true });
      }
      await refreshAfterChange();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRate(book, value) {
    setActionError(null);
    setBusyId(book.id);
    try {
      await patchBook(book.id, { rating: value === '' ? null : Number(value) });
      await refreshAfterChange();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(book) {
    setActionError(null);
    setBusyId(book.id);
    try {
      await deleteBook(book.id);
      await refreshAfterChange();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>Reading List</h1>
        <p>
          A small full-stack reading tracker. Books live in the Express server's memory and are
          stored again on restart.
        </p>
      </header>

      <StatsPanel stats={stats} error={statsError} />

      <Filters filters={filters} onChange={setFilters} />

      <BookForm
        key={editingBook ? `edit-${editingBook.id}` : 'new'}
        initialBook={editingBook}
        onSubmit={handleFormSubmit}
        onCancel={() => setEditingBook(null)}
        submitting={submitting}
        error={formError}
      />

      {actionError && (
        <p className="error action-error" role="alert">
          {actionError}
        </p>
      )}

      <section className="panel" aria-labelledby="books-heading">
        <h2 id="books-heading">Books</h2>
        {listError && (
          <p className="error" role="alert">
            {listError}
          </p>
        )}
        {!listError && listLoading && <p>Loading books...</p>}
        {!listError && !listLoading && books.length === 0 && <p>No books found.</p>}
        {!listError && !listLoading && books.length > 0 && (
          <BookList
            books={books}
            onEdit={(book) => {
              setFormError(null);
              setEditingBook(book);
            }}
            onToggleRead={handleToggleRead}
            onRate={handleRate}
            onDelete={handleDelete}
            busyId={busyId}
          />
        )}
      </section>
    </main>
  );
}
