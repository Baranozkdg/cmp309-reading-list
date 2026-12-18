import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getMe, login as loginApi, register as registerApi } from './api/auth.js';
import { formatApiError, setAuthToken, setUnauthorizedHandler } from './api/request.js';

const TOKEN_KEY = 'readinglist_token';
const USER_KEY = 'readinglist_user';

const AuthContext = createContext(null);

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors.
  }
}

function readStoredUser() {
  const raw = readStorage(USER_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStorage(TOKEN_KEY));
  const [user, setUser] = useState(() => (readStorage(TOKEN_KEY) ? readStoredUser() : null));
  const [checkingSession, setCheckingSession] = useState(() => Boolean(readStorage(TOKEN_KEY)));
  const [sessionMessage, setSessionMessage] = useState(null);

  const logout = useCallback((message = null) => {
    setAuthToken(null);
    writeStorage(TOKEN_KEY, null);
    writeStorage(USER_KEY, null);
    setToken(null);
    setUser(null);
    setSessionMessage(message);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout('Your session has expired');
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    // Re-sync the helper with the stored token on mount so the first request always has it.
    setAuthToken(readStorage(TOKEN_KEY));

    const storedToken = readStorage(TOKEN_KEY);
    if (!storedToken) {
      setCheckingSession(false);
      return undefined;
    }

    let active = true;
    getMe()
      .then((freshUser) => {
        if (!active) return;
        setUser(freshUser);
        writeStorage(USER_KEY, JSON.stringify(freshUser));
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) {
          logout('Your session has expired');
        } else {
          setSessionMessage(formatApiError(error));
        }
      })
      .finally(() => {
        if (active) {
          setCheckingSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, [logout]);

  const saveSession = useCallback((data) => {
    setAuthToken(data.token);
    writeStorage(TOKEN_KEY, data.token);
    writeStorage(USER_KEY, JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    setSessionMessage(null);
    setCheckingSession(false);
    return data.user;
  }, []);

  const login = useCallback(
    async (email, password) => {
      const data = await loginApi(email, password);
      return saveSession(data);
    },
    [saveSession]
  );

  const register = useCallback(
    async (email, password) => {
      await registerApi(email, password);
      // Registration always creates a normal user; log in with the same credentials.
      const data = await loginApi(email, password);
      return saveSession(data);
    },
    [saveSession]
  );

  const clearSessionMessage = useCallback(() => setSessionMessage(null), []);

  const value = useMemo(
    () => ({
      user,
      token,
      checkingSession,
      sessionMessage,
      clearSessionMessage,
      login,
      register,
      logout,
    }),
    [user, token, checkingSession, sessionMessage, clearSessionMessage, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
