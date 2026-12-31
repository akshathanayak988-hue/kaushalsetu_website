import { AdminMfaGate } from '@/components/AdminMfa';
import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/lib/types';

interface Props {
  children: ReactNode;
  roles?: UserRole[];
}

export default function ProtectedRoute({ children, roles }: Props) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // First sign-in: finish onboarding before anything else (admins skip it).
  if (profile && profile.onboarding_completed === false && profile.role !== 'admin') {
    return <Navigate to="/onboarding" replace />;
  }

  if (roles && !profile) {
    return <Navigate to="/login" replace />;
  }

  if (roles && profile && !roles.includes(profile.role)) {
    const redirect = `/${profile.role}/dashboard`;
    return <Navigate to={redirect} replace />;
  }

  return profile?.role === 'admin' && roles?.includes('admin') ? <AdminMfaGate>{children}</AdminMfaGate> : <>{children}</>;
}
