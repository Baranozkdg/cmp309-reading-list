import { useState } from 'react';

export default function AuthorsPanel({
  authors,
  onAdd,
  onDelete,
  submitting,
  deletingId,
  error,
  loadError,
}) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const saved = await onAdd({
      name,
      born: born === '' ? undefined : Number(born),
    });
    if (saved) {
      setName('');
      setBorn('');
    }
  }

  return (
    <section className="panel" aria-labelledby="authors-heading">
      <h2 id="authors-heading">Authors</h2>
      {loadError && (
        <p className="error" role="alert">
          {loadError}
        </p>
      )}

      <form className="author-form" onSubmit={handleSubmit}>
        <label>
          Author name
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Ursula K. Le Guin"
          />
        </label>
        <label>
          Born (optional)
          <input
            type="number"
            value={born}
            onChange={(event) => setBorn(event.target.value)}
            placeholder="e.g. 1929"
          />
        </label>
        <button type="submit" className="primary" disabled={submitting}>
          {submitting ? 'Adding...' : 'Add author'}
        </button>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <ul className="author-list">
        {authors.map((author) => (
          <li key={author.id}>
            <span>
              <strong>{author.name}</strong>
              {author.born !== undefined && author.born !== null ? ` (born ${author.born})` : ''}
            </span>
            <button
              type="button"
              className="danger"
              onClick={() => onDelete(author)}
              disabled={deletingId === author.id}
            >
              {deletingId === author.id ? 'Deleting...' : 'Delete'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
