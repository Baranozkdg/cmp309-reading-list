import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { formatApiError } from '../api/request.js';

export default function LoginPage() {
  const { user, token, checkingSession, login, register, sessionMessage, clearSessionMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (token && user && !checkingSession) {
    return <Navigate to="/books" replace />;
  }

  const from = location.state && location.state.from;
  const redirectPath = from
    ? `${from.pathname}${from.search || ''}${from.hash || ''}`
    : '/books';

  function switchMode(nextMode) {
    setMode(nextMode);
    setError(null);
    if (clearSessionMessage) clearSessionMessage();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password);
      }
      navigate(redirectPath, { replace: true });
    } catch (submitError) {
      setError(formatApiError(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="panel auth-card">
        <h1>Reading List</h1>
        <p className="auth-subtitle">
          Sign in to keep track of your own books. Authors are shared with other readers.
        </p>

        {sessionMessage && (
          <p className="notice" role="status">
            {sessionMessage}
          </p>
        )}

        <div className="mode-toggle" role="tablist" aria-label="Choose login or registration">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => switchMode('login')}
            aria-pressed={mode === 'login'}
          >
            Log in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => switchMode('register')}
            aria-pressed={mode === 'register'}
          >
            Register
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="At least 8 characters"
            />
          </label>

          {mode === 'register' && (
            <p className="hint">New accounts are always created as normal users.</p>
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="primary" disabled={submitting}>
            {submitting
              ? mode === 'login'
                ? 'Logging in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Log in'
                : 'Create account'}
          </button>
        </form>
      </section>
    </main>
  );
}
