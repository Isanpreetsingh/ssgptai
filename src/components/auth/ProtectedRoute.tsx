import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useFraudCheck } from '@/hooks/useFraudCheck';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user, loading } = useAuth();
  const { isFraud, loading: fraudLoading } = useFraudCheck();
  const location = useLocation();

  if (loading || fraudLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Loading your AI assistant...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    // For root path, show landing hero; other routes go to auth
    if (location.pathname === '/') {
      return <Navigate to="/landing" replace />;
    }
    return <Navigate to="/auth" replace />;
  }

  // Redirect fraud-flagged users to Hall of Shame (except when already there)
  if (isFraud && location.pathname !== '/shame' && location.pathname !== '/contact') {
    return <Navigate to="/shame" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
