import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Profile, TipoUsuario, AuthState, LoginResult } from '@/types/auth';
import type { Session } from '@supabase/supabase-js';

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);

  const fetchProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error || !data) {
      setProfile(null);
      return null;
    }

    const nextProfile = data as Profile;
    setProfile(nextProfile);
    return nextProfile;
  }, []);

  // Set up auth listener BEFORE checking session
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        setSession(newSession);

        if (newSession?.user) {
          setIsLoading(true);
          setTimeout(() => {
            fetchProfile(newSession.user.id).finally(() => setIsLoading(false));
          }, 0);
        } else {
          setProfile(null);
          setIsLoading(false);
        }

        if (event === 'SIGNED_OUT') {
          setProfile(null);
          setIsLoading(false);
        }
      }
    );

    // Then check existing session
    setIsLoading(true);
    supabase.auth.getSession().then(({ data: { session: existingSession } }) => {
      setSession(existingSession);
      if (existingSession?.user) {
        fetchProfile(existingSession.user.id).finally(() => setIsLoading(false));
      } else {
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  const login = useCallback(async (email: string, password: string): Promise<LoginResult> => {
    setIsLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setIsLoading(false);
      return { error: error.message };
    }

    setSession(data.session);

    if (!data.user) {
      setIsLoading(false);
      return { error: 'Usuário não encontrado para esta sessão.' };
    }

    const nextProfile = await fetchProfile(data.user.id);
    if (!nextProfile) {
      await supabase.auth.signOut();
      setIsLoading(false);
      return { error: 'Perfil não encontrado. Contate o administrador.' };
    }

    if (nextProfile.status !== 'ativo') {
      await supabase.auth.signOut();
      setIsLoading(false);
      return { error: 'Conta inativa ou bloqueada.' };
    }

    setIsLoading(false);
    return { profile: nextProfile };
  }, [fetchProfile]);

  const signup = useCallback(async (
    email: string,
    password: string,
    nome: string,
    tipo: TipoUsuario = 'cliente'
  ): Promise<{ error?: string }> => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { nome, tipo_usuario: tipo },
      },
    });
    if (error) {
      return { error: error.message };
    }
    return {};
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
    setIsLoading(false);
  }, []);

  return (
    <AuthContext.Provider value={{
      profile,
      isAuthenticated: !!session && !!profile && profile.status === 'ativo',
      isLoading,
      login,
      signup,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
