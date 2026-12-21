import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const roleHomeRoutes = {
  PATIENT: '/patient',
  RECEPTIONIST: '/reception',
  STAFF: '/staff',
  ADMIN: '/admin',
};

const ProtectedRoute = ({ allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background text-secondary" role="status">
        Restoring your session…
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={roleHomeRoutes[user.role] || '/login'} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
