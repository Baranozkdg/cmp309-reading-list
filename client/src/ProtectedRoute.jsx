import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

export default function ProtectedRoute({ children }) {
  const { token, user, checkingSession } = useAuth();
  const location = useLocation();

  if (checkingSession) {
    return <p className="checking">Checking your session...</p>;
  }

  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
