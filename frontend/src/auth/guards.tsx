import { ShieldX } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { Empty } from '../components/ui/States';
import { useAuth } from './useAuth';

// No session: go to the sign-in page, and come back here afterwards
export function RequireSession() {
  const { session } = useAuth();
  const location = useLocation();
  if (!session) return <Navigate to="/signin" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

// Hiding admin pages is only a convenience: the backend answers 403 to an analyst on every one of their calls
export function RequireAdmin() {
  const { session } = useAuth();
  if (session?.role === 'ADMIN') return <Outlet />;
  return (
    <Empty icon={ShieldX} title="This page is for admins" action={<Link className="btn" to="/app">Back to overview</Link>}>
      You are signed in as an analyst. Ask an admin if you need something from here.
    </Empty>
  );
}
