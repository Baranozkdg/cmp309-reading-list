export default function StatsPanel({ stats, error }) {
  return (
    <section className="panel stats" aria-labelledby="stats-heading">
      <h2 id="stats-heading">Statistics</h2>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!error && !stats && <p>Loading statistics...</p>}
      {!error && stats && (
        <>
          <div className="stats-grid">
            <p>
              <strong>{stats.total}</strong>
              <span>Total</span>
            </p>
            <p>
              <strong>{stats.read}</strong>
              <span>Read</span>
            </p>
            <p>
              <strong>{stats.unread}</strong>
              <span>Unread</span>
            </p>
            <p>
              <strong>{stats.averageRating === null ? '—' : stats.averageRating}</strong>
              <span>Average rating</span>
            </p>
          </div>
          <p className="genre-stats">
            By genre:{' '}
            {Object.entries(stats.byGenre)
              .map(([genre, count]) => `${genre} (${count})`)
              .join(', ')}
          </p>
        </>
      )}
    </section>
  );
}
