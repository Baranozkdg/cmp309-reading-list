import { useState } from 'react';

export default function AuthorsPanel({
  authors,
  onAdd,
  onUpdate,
  onDelete,
  canManage,
  submitting,
  deletingId,
  error,
  loadError,
}) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [editingId, setEditingId] = useState(null);

  function resetForm() {
    setName('');
    setBorn('');
    setEditingId(null);
  }

  function startEdit(author) {
    setEditingId(author.id);
    setName(author.name ?? '');
    setBorn(author.born === undefined || author.born === null ? '' : String(author.born));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const payload = {
      name,
      born: born === '' ? undefined : Number(born),
    };
    const saved = editingId ? await onUpdate(editingId, payload) : await onAdd(payload);
    if (saved) {
      resetForm();
    }
  }

  async function handleDelete(author) {
    const deleted = await onDelete(author);
    if (deleted && editingId === author.id) {
      resetForm();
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
          {submitting ? 'Saving...' : editingId ? 'Save author' : 'Add author'}
        </button>
        {editingId && (
          <button type="button" onClick={resetForm} disabled={submitting}>
            Cancel
          </button>
        )}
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
            {canManage && (
              <span className="author-actions">
                <button type="button" onClick={() => startEdit(author)} disabled={submitting}>
                  Edit
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => handleDelete(author)}
                  disabled={deletingId === author.id}
                >
                  {deletingId === author.id ? 'Deleting...' : 'Delete'}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
