const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

export default function Filters({ filters, authors, onChange }) {
  function update(field) {
    return (event) => onChange({ ...filters, [field]: event.target.value });
  }

  return (
    <section className="panel" aria-labelledby="filters-heading">
      <h2 id="filters-heading">Search, filter and sort</h2>
      <div className="filters-grid">
        <label>
          Search title
          <input
            type="search"
            value={filters.q}
            onChange={update('q')}
            placeholder="e.g. Dune"
          />
        </label>

        <label>
          Author
          <select value={filters.author} onChange={update('author')}>
            <option value="">All authors</option>
            {authors.map((author) => (
              <option key={author.id} value={author.id}>
                {author.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Tag
          <input
            type="text"
            value={filters.tag}
            onChange={update('tag')}
            placeholder="e.g. classic"
          />
        </label>

        <label>
          Genre
          <select value={filters.genre} onChange={update('genre')}>
            <option value="">All genres</option>
            {GENRES.map((genre) => (
              <option key={genre} value={genre}>
                {genre}
              </option>
            ))}
          </select>
        </label>

        <label>
          Reading status
          <select value={filters.read} onChange={update('read')}>
            <option value="">All books</option>
            <option value="true">Read</option>
            <option value="false">Unread</option>
          </select>
        </label>

        <label>
          Sort by
          <select value={filters.sort} onChange={update('sort')}>
            <option value="createdAt">Date added</option>
            <option value="title">Title</option>
            <option value="year">Year</option>
            <option value="rating">Rating</option>
          </select>
        </label>

        <label>
          Direction
          <select value={filters.order} onChange={update('order')}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </label>
      </div>
    </section>
  );
}
