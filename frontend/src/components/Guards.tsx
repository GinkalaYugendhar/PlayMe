import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageSpinner } from './ui';

/** Pages that need an account (library, profile). Anonymous visitors are sent to sign in and back. */
export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Login/register pages bounce signed-in users to the app. */
export function PublicOnly() {
  const { user, loading } = useAuth();
  if (loading) return <PageSpinner />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Waits for the session restore before rendering the app shell, so there is no sign-in flash. */
export function SessionGate() {
  const { loading } = useAuth();
  if (loading) return <PageSpinner />;
  return <Outlet />;
}
