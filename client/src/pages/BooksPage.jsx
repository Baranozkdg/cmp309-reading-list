import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import {
  fetchBooks,
  fetchStats,
  createBook,
  updateBook,
  patchBook,
  deleteBook,
} from '../api/books.js';
import { fetchAuthors, createAuthor, updateAuthor, deleteAuthor } from '../api/authors.js';
import { formatApiError } from '../api/request.js';
import Filters from '../components/Filters.jsx';
import AuthorsPanel from '../components/AuthorsPanel.jsx';
import BookForm from '../components/BookForm.jsx';
import BookList from '../components/BookList.jsx';
import StatsPanel from '../components/StatsPanel.jsx';

const PAGE_SIZE = 4;
const DEFAULT_FILTERS = {
  q: '',
  author: '',
  tag: '',
  genre: '',
  read: '',
  sort: 'createdAt',
  order: 'asc',
};

export default function BooksPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [books, setBooks] = useState([]);
  const [totalBooks, setTotalBooks] = useState(0);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);

  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(null);

  const [authors, setAuthors] = useState([]);
  const [authorsLoadError, setAuthorsLoadError] = useState(null);
  const [authorError, setAuthorError] = useState(null);
  const [authorSubmitting, setAuthorSubmitting] = useState(false);
  const [deletingAuthorId, setDeletingAuthorId] = useState(null);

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
      setStatsError(formatApiError(error));
    }
  }, []);

  const loadAuthors = useCallback(async () => {
    try {
      const data = await fetchAuthors();
      setAuthors(data);
      setAuthorsLoadError(null);
    } catch (error) {
      setAuthorsLoadError(formatApiError(error));
    }
  }, []);

  useEffect(() => {
    loadStats();
    loadAuthors();
  }, [loadStats, loadAuthors]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadBooks() {
      setListLoading(true);
      setListError(null);
      try {
        const params = {
          page,
          limit: PAGE_SIZE,
          sort: filters.sort,
          order: filters.order,
        };
        if (filters.q.trim() !== '') params.q = filters.q.trim();
        if (filters.author !== '') params.author = filters.author;
        if (filters.tag.trim() !== '') params.tag = filters.tag.trim();
        if (filters.genre !== '') params.genre = filters.genre;
        if (filters.read !== '') params.read = filters.read;

        const data = await fetchBooks(params, controller.signal);
        setBooks(data.books);
        setTotalBooks(data.total);
        setListLoading(false);
      } catch (error) {
        if (error.name === 'AbortError') {
          return;
        }
        setListError(formatApiError(error));
        setListLoading(false);
      }
    }

    loadBooks();
    return () => controller.abort();
  }, [filters, page, reloadKey]);

  useEffect(() => {
    if (!listLoading && !listError && books.length === 0 && page > 1) {
      setPage((current) => Math.max(1, current - 1));
    }
  }, [books, listLoading, listError, page]);

  async function refreshAfterChange() {
    setReloadKey((key) => key + 1);
    await loadStats();
  }

  function handleFiltersChange(nextFilters) {
    setFilters(nextFilters);
    setPage(1);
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
      setFormError(formatApiError(error));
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
      setActionError(formatApiError(error));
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
      setActionError(formatApiError(error));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteBook(book) {
    setActionError(null);
    setBusyId(book.id);
    try {
      await deleteBook(book.id);
      if (books.length === 1 && page > 1) {
        setPage(page - 1);
        await loadStats();
      } else {
        await refreshAfterChange();
      }
    } catch (error) {
      setActionError(formatApiError(error));
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddAuthor(author) {
    setAuthorSubmitting(true);
    setAuthorError(null);
    try {
      await createAuthor(author);
      await loadAuthors();
      return true;
    } catch (error) {
      setAuthorError(formatApiError(error));
      return false;
    } finally {
      setAuthorSubmitting(false);
    }
  }

  async function handleUpdateAuthor(id, changes) {
    setAuthorSubmitting(true);
    setAuthorError(null);
    try {
      await updateAuthor(id, changes);
      await loadAuthors();
      return true;
    } catch (error) {
      setAuthorError(formatApiError(error));
      return false;
    } finally {
      setAuthorSubmitting(false);
    }
  }

  async function handleDeleteAuthor(author) {
    setAuthorError(null);
    setDeletingAuthorId(author.id);
    try {
      await deleteAuthor(author.id);
      await loadAuthors();
      if (filters.author === author.id) {
        setFilters((previous) => ({ ...previous, author: '' }));
        setPage(1);
      }
      return true;
    } catch (error) {
      setAuthorError(formatApiError(error));
      return false;
    } finally {
      setDeletingAuthorId(null);
    }
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const totalPages = Math.max(1, Math.ceil(totalBooks / PAGE_SIZE));
  const hasPreviousPage = page > 1;
  const hasNextPage = page < totalPages;

  return (
    <main className="app">
      <header className="app-header topbar">
        <div>
          <h1>Reading List</h1>
          <p>
            Signed in as <strong>{user.email}</strong>{' '}
            <span className="badge role-badge">{user.role}</span>
          </p>
        </div>
        <button type="button" onClick={handleLogout}>
          Log out
        </button>
      </header>

      <StatsPanel stats={stats} error={statsError} />

      <AuthorsPanel
        authors={authors}
        onAdd={handleAddAuthor}
        onUpdate={handleUpdateAuthor}
        onDelete={handleDeleteAuthor}
        canManage={user.role === 'admin'}
        submitting={authorSubmitting}
        deletingId={deletingAuthorId}
        error={authorError}
        loadError={authorsLoadError}
      />

      <Filters filters={filters} authors={authors} onChange={handleFiltersChange} />

      <BookForm
        key={editingBook ? `edit-${editingBook.id}` : 'new'}
        initialBook={editingBook}
        authors={authors}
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
        <h2 id="books-heading">My books</h2>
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
            onDelete={handleDeleteBook}
            busyId={busyId}
          />
        )}

        {!listError && (
          <div className="pagination">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={!hasPreviousPage || listLoading}
            >
              Previous
            </button>
            <span>
              Page {page} of {totalPages} &middot; {totalBooks} book{totalBooks === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={!hasNextPage || listLoading}
            >
              Next
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
