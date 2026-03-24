import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  User, List, LogOut, Shield, Wrench, Package, ShoppingCart,
  Users, ClipboardList, BarChart3, Settings, History, FileText,
  Boxes, ChevronRight,
} from 'lucide-react';
import type { TipoUsuario } from '@/types/auth';

const ROLE_LABELS: Record<TipoUsuario, string> = {
  admin: 'Administrador',
  operador: 'Operador',
  tecnico: 'Técnico',
  cliente: 'Cliente',
  dev: 'Desenvolvedor',
};

interface ListItem {
  label: string;
  path: string;
  icon: React.ElementType;
}

const LISTS_BY_ROLE: Record<TipoUsuario, ListItem[]> = {
  admin: [
    { label: 'Administradores', path: '/admin/usuarios', icon: Users },
    { label: 'Técnicos', path: '/admin/usuarios', icon: Wrench },
    { label: 'Clientes', path: '/admin/usuarios', icon: User },
    { label: 'Lotes', path: '/admin/lotes', icon: Package },
    { label: 'Ordens de Serviço', path: '/admin/assistencia', icon: ClipboardList },
    { label: 'Relatórios', path: '/admin', icon: BarChart3 },
  ],
  dev: [
    { label: 'Usuários', path: '/admin/usuarios', icon: Users },
    { label: 'Lotes', path: '/admin/lotes', icon: Package },
    { label: 'Ordens de Serviço', path: '/admin/assistencia', icon: ClipboardList },
    { label: 'Comissões', path: '/admin/dev', icon: BarChart3 },
  ],
  tecnico: [
    { label: 'Meus Atendimentos', path: '/admin/assistencia', icon: Wrench },
    { label: 'Tarefas / OS', path: '/admin/tecnico', icon: ClipboardList },
    { label: 'Lotes Vinculados', path: '/admin/lotes', icon: Package },
    { label: 'Peças', path: '/admin/pecas', icon: Boxes },
    { label: 'Histórico', path: '/admin/totem/historico', icon: History },
  ],
  operador: [
    { label: 'Estoque', path: '/admin/estoque', icon: Package },
    { label: 'Peças', path: '/admin/pecas', icon: Boxes },
    { label: 'Lotes', path: '/admin/lotes', icon: Package },
    { label: 'E-commerce', path: '/admin/ecommerce', icon: ShoppingCart },
  ],
  cliente: [
    { label: 'Minhas Solicitações', path: '/minha-conta', icon: FileText },
    { label: 'Meus Pedidos', path: '/minha-conta', icon: ShoppingCart },
    { label: 'Histórico', path: '/minha-conta', icon: History },
  ],
};

interface AvatarMenuProps {
  variant?: 'admin' | 'client';
}

export default function AvatarMenu({ variant = 'admin' }: AvatarMenuProps) {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [listsOpen, setListsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setListsOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  if (!profile) return null;

  const initials = (profile.nome || 'U').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const role = profile.tipo_usuario;
  const lists = LISTS_BY_ROLE[role] || [];
  const profilePath = variant === 'client' ? '/minha-conta' : '/admin/perfil';

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate(variant === 'client' ? '/' : '/admin/login', { replace: true });
  };

  return (
    <div className="relative" ref={menuRef}>
      {/* Avatar trigger */}
      <button
        onClick={() => { setOpen(!open); setListsOpen(false); }}
        className="flex items-center gap-2 p-1 rounded-lg hover:ring-2 hover:ring-primary/30 transition-all active:scale-95"
      >
        <Avatar className="h-9 w-9 rounded-lg border-2 border-primary/20">
          <AvatarImage src={profile.avatar_url || undefined} alt={profile.nome} className="rounded-lg" />
          <AvatarFallback className="text-xs font-bold bg-primary/10 text-primary rounded-lg">{initials}</AvatarFallback>
        </Avatar>
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-12 w-72 bg-card border border-border rounded-xl shadow-xl z-[100] animate-in fade-in slide-in-from-top-2 duration-200 overflow-hidden">
          {/* User info header */}
          <div className="p-4 border-b border-border bg-muted/30">
            <div className="flex items-center gap-3">
              <Avatar className="h-11 w-11 rounded-lg border-2 border-primary/20">
                <AvatarImage src={profile.avatar_url || undefined} className="rounded-lg" />
                <AvatarFallback className="text-sm font-bold bg-primary/10 text-primary rounded-lg">{initials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">{profile.nome}</p>
                <p className="text-xs text-muted-foreground truncate">{profile.email}</p>
                <span className="inline-block mt-0.5 text-[10px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full capitalize">
                  {ROLE_LABELS[role]}
                </span>
              </div>
            </div>
          </div>

          {/* Menu items */}
          <div className="py-1">
            {/* Perfil */}
            <Link
              to={profilePath}
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 px-4 py-3 text-sm text-foreground hover:bg-muted transition-colors"
            >
              <User className="h-4 w-4 text-muted-foreground" />
              <span>Perfil / Meus dados</span>
            </Link>

            {/* Listas */}
            {lists.length > 0 && (
              <div>
                <button
                  onClick={() => setListsOpen(!listsOpen)}
                  className="flex items-center justify-between w-full px-4 py-3 text-sm text-foreground hover:bg-muted transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <List className="h-4 w-4 text-muted-foreground" />
                    <span>Listas</span>
                  </div>
                  <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${listsOpen ? 'rotate-90' : ''}`} />
                </button>

                {listsOpen && (
                  <div className="bg-muted/20 border-t border-border">
                    {lists.map((item) => (
                      <Link
                        key={item.label}
                        to={item.path}
                        onClick={() => { setOpen(false); setListsOpen(false); }}
                        className="flex items-center gap-3 px-6 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sair */}
          <div className="border-t border-border py-1">
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 w-full px-4 py-3 text-sm text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              <span className="font-medium">Sair</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
