import { useAuth } from '@/contexts/AuthContext';

/** Returns the empresa_id of the currently logged-in user, or null. */
export function useEmpresaId(): string | null {
  const { profile } = useAuth();
  return profile?.empresa_id ?? null;
}
