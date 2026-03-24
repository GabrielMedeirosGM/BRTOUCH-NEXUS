import type { Database } from '@/integrations/supabase/types';

export type TipoUsuario = Database['public']['Enums']['tipo_usuario'];
export type AppRole = Database['public']['Enums']['app_role'];
export type StatusUsuario = Database['public']['Enums']['status_usuario'];

export interface Profile {
  id: string;
  user_id: string;
  empresa_id: string | null;
  nome: string;
  email: string | null;
  tipo_usuario: TipoUsuario;
  status: StatusUsuario;
  avatar_url: string | null;
}

export interface LoginResult {
  error?: string;
  profile?: Profile;
}

export interface AuthState {
  profile: Profile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  signup: (email: string, password: string, nome: string, tipo?: TipoUsuario) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
}

// Permissions map per role
export const ROLE_PERMISSIONS: Record<TipoUsuario, string[]> = {
  admin: ['dashboard', 'estoque', 'assistencia', 'pedidos', 'ecommerce', 'itens', 'os', 'totem', 'configuracoes', 'relatorios'],
  operador: ['estoque', 'itens', 'ecommerce'],
  tecnico: ['estoque', 'assistencia', 'os', 'totem', 'itens', 'ecommerce', 'pedidos'],
  cliente: ['loja', 'produtos', 'carrinho', 'checkout'],
  dev: ['dashboard', 'estoque', 'assistencia', 'pedidos', 'ecommerce', 'itens', 'os', 'totem', 'dev', 'configuracoes', 'relatorios'],
};

// Admin sidebar routes accessible per role
export const ADMIN_ROUTES_BY_ROLE: Record<TipoUsuario, string[]> = {
  admin: ['/admin', '/admin/estoque', '/admin/assistencia', '/admin/pedidos', '/admin/ecommerce', '/admin/itens', '/admin/pecas', '/admin/totem/historico', '/admin/usuarios', '/admin/perfil', '/admin/lotes'],
  operador: ['/admin/estoque', '/admin/ecommerce', '/admin/itens', '/admin/pecas', '/admin/totem/historico', '/admin/perfil', '/admin/lotes'],
  tecnico: ['/admin/tecnico', '/admin/estoque', '/admin/assistencia', '/admin/ecommerce', '/admin/pecas', '/admin/pedidos', '/admin/totem/historico', '/admin/perfil'],
  cliente: [],
  dev: ['/admin', '/admin/estoque', '/admin/assistencia', '/admin/pedidos', '/admin/ecommerce', '/admin/itens', '/admin/pecas', '/admin/dev', '/admin/totem/historico', '/admin/usuarios', '/admin/perfil', '/admin/lotes'],
};

/** Default landing page per role */
export const ROLE_HOME: Record<TipoUsuario, string> = {
  admin: '/admin',
  operador: '/admin/estoque',
  tecnico: '/admin/tecnico',
  cliente: '/',
  dev: '/admin',
};
