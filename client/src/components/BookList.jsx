export default function BookList({ books, onEdit, onToggleRead, onRate, onDelete, busyId, error }) {
  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }

  return (
    <div className="book-list">
      {books.map((book) => {
        const busy = busyId === book.id;
        return (
          <article className="book-card" key={book.id}>
            <div className="book-main">
              <h3>{book.title}</h3>
              <p className="book-meta">
                {book.author} &middot; {book.year} &middot; <span className="badge">{book.genre}</span>
              </p>
              <p className="book-status">
                {book.read ? 'Read' : 'Unread'} &middot; Rating:{' '}
                {book.rating === null ? 'none' : `${book.rating}/5`}
              </p>
            </div>
            <div className="book-actions">
              <button type="button" onClick={() => onEdit(book)} disabled={busy}>
                Edit
              </button>
              <button type="button" onClick={() => onToggleRead(book)} disabled={busy}>
                {book.read ? 'Mark unread' : 'Mark read'}
              </button>
              <label className="rate-label">
                Rate
                <select
                  value={book.rating === null ? '' : String(book.rating)}
                  onChange={(event) => onRate(book, event.target.value)}
                  disabled={busy || !book.read}
                  title={book.read ? 'Set rating' : 'Mark the book as read first'}
                >
                  <option value="">None</option>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <option key={value} value={String(value)}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="danger" onClick={() => onDelete(book)} disabled={busy}>
                Delete
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
