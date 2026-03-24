import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import type { TipoUsuario } from '@/types/auth';

interface AuthGuardProps {
  children: React.ReactNode;
  allowedRoles?: TipoUsuario[];
  redirectTo?: string;
}

export default function AuthGuard({ children, allowedRoles, redirectTo = '/admin/login' }: AuthGuardProps) {
  const { profile, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground text-sm">Carregando...</div>
      </div>
    );
  }

  if (!isAuthenticated || !profile) {
    return <Navigate to={redirectTo} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(profile.tipo_usuario)) {
    const fallback =
      profile.tipo_usuario === 'cliente' ? '/' :
      profile.tipo_usuario === 'tecnico' ? '/admin/assistencia' :
      profile.tipo_usuario === 'operador' ? '/admin/estoque' :
      '/admin';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
}
