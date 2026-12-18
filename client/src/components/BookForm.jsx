import { useEffect, useState } from 'react';

const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

function getInitialForm(book, authors) {
  if (!book) {
    return {
      title: '',
      author: authors[0]?.id ?? '',
      year: '',
      genre: 'fiction',
      read: false,
      rating: '',
      tags: '',
    };
  }
  return {
    title: String(book.title ?? ''),
    author: String(book.author?.id ?? book.author ?? ''),
    year: String(book.year ?? ''),
    genre: String(book.genre ?? 'fiction'),
    read: Boolean(book.read),
    rating: book.rating === null || book.rating === undefined ? '' : String(book.rating),
    tags: Array.isArray(book.tags) ? book.tags.join(', ') : '',
  };
}

export default function BookForm({ initialBook, authors, onSubmit, onCancel, submitting, error }) {
  const [form, setForm] = useState(() => getInitialForm(initialBook, authors));

  useEffect(() => {
    if (!form.author && authors.length > 0) {
      setForm((previous) => ({ ...previous, author: authors[0].id }));
    }
  }, [authors, form.author]);

  function updateField(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const saved = await onSubmit({
      title: form.title,
      author: form.author,
      year: form.year === '' ? null : Number(form.year),
      genre: form.genre,
      read: form.read,
      rating: form.rating === '' ? null : Number(form.rating),
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag !== ''),
    });
    if (saved) {
      setForm(getInitialForm(null, authors));
    }
  }

  return (
    <section className="panel" aria-labelledby="book-form-heading">
      <h2 id="book-form-heading">{initialBook ? `Edit book` : 'Add a book'}</h2>
      <form className="book-form" onSubmit={handleSubmit}>
        <label>
          Title
          <input
            type="text"
            value={form.title}
            onChange={(event) => updateField('title', event.target.value)}
            placeholder="Book title"
          />
        </label>

        <label>
          Author
          <select
            value={form.author}
            onChange={(event) => updateField('author', event.target.value)}
            disabled={authors.length === 0}
          >
            <option value="">Select an author</option>
            {authors.map((author) => (
              <option key={author.id} value={author.id}>
                {author.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Year
          <input
            type="number"
            value={form.year}
            onChange={(event) => updateField('year', event.target.value)}
            placeholder="e.g. 1984"
          />
        </label>

        <label>
          Genre
          <select value={form.genre} onChange={(event) => updateField('genre', event.target.value)}>
            {GENRES.map((genre) => (
              <option key={genre} value={genre}>
                {genre}
              </option>
            ))}
          </select>
        </label>

        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={form.read}
            onChange={(event) => {
              const checked = event.target.checked;
              setForm((previous) => ({
                ...previous,
                read: checked,
                rating: checked ? previous.rating : '',
              }));
            }}
          />
          Read
        </label>

        <label>
          Rating
          <select
            value={form.rating}
            onChange={(event) => updateField('rating', event.target.value)}
            disabled={!form.read}
          >
            <option value="">No rating</option>
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={String(value)}>
                {value}
              </option>
            ))}
          </select>
        </label>

        <label className="tags-field">
          Tags (comma separated, max 5)
          <input
            type="text"
            value={form.tags}
            onChange={(event) => updateField('tags', event.target.value)}
            placeholder="classic, fantasy"
          />
        </label>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button type="submit" className="primary" disabled={submitting}>
            {submitting ? 'Saving...' : initialBook ? 'Save changes' : 'Add book'}
          </button>
          {initialBook && (
            <button type="button" onClick={onCancel} disabled={submitting}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
