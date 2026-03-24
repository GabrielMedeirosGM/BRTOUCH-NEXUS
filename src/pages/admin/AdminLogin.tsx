import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { LogIn, Loader2, Shield, Wrench, User, Code, Zap } from 'lucide-react';
import { toast } from 'sonner';
import logo from '@/assets/logo-brtouch.png';
import ThemeToggle from '@/components/ThemeToggle';
import { ROLE_HOME } from '@/types/auth';

const QUICK_ACCESS = [
  { label: 'Admin', email: 'admin@brtouch.com.br', password: 'admin123', icon: <Shield className="h-4 w-4" />, color: 'bg-red-500/10 text-red-600 border-red-200 dark:border-red-800' },
  { label: 'Técnico', email: 'tecnico@brtouch.com.br', password: 'tecnico123', icon: <Wrench className="h-4 w-4" />, color: 'bg-blue-500/10 text-blue-600 border-blue-200 dark:border-blue-800' },
  { label: 'Operador', email: 'operador@brtouch.com.br', password: 'operador123', icon: <Zap className="h-4 w-4" />, color: 'bg-amber-500/10 text-amber-600 border-amber-200 dark:border-amber-800' },
  { label: 'Dev', email: 'admin@brtouch.com.br', password: 'admin123', icon: <Code className="h-4 w-4" />, color: 'bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:border-emerald-800' },
];

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, profile, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated && profile) {
      navigate(ROLE_HOME[profile.tipo_usuario] || '/admin', { replace: true });
    }
  }, [isAuthenticated, profile, navigate]);

  const doLogin = async (em: string, pw: string) => {
    if (!em || !pw) { toast.error('Preencha e-mail e senha'); return; }
    setLoading(true);
    const { error, profile: p } = await login(em, pw);
    setLoading(false);
    if (error) { toast.error('Credenciais inválidas', { description: error }); return; }
    if (!p) { toast.error('Perfil não encontrado.'); return; }
    toast.success('Login realizado');
    navigate(ROLE_HOME[p.tipo_usuario] || '/admin', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-background">
      <div className="fixed top-4 right-4 z-50"><ThemeToggle /></div>

      {/* Brand panel (desktop) */}
      <div className="hidden lg:flex w-1/2 bg-zinc-900 relative overflow-hidden flex-col items-center justify-center p-12">
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-700 via-zinc-800 to-zinc-900 opacity-90" />
        <div className="relative z-10 w-full text-center flex flex-col items-center justify-center">
          <img src={logo} alt="BR Touch" className="w-full max-w-md xl:max-w-lg object-contain mx-auto drop-shadow-2xl" />
        </div>
        <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-white/5" />
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/5" />
      </div>

      {/* Login form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex justify-center mb-8">
            <img src={logo} alt="BR Touch" className="h-48 w-48 sm:h-64 sm:w-64 object-contain" />
          </div>

          <h2 className="font-display text-2xl font-bold text-foreground mb-1">Entrar</h2>
          <p className="text-sm text-muted-foreground mb-6">Faça login com seu e-mail e senha</p>

          {/* Quick access */}
          <div className="mb-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Acesso rápido</p>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_ACCESS.map((qa) => (
                <button
                  key={qa.label}
                  type="button"
                  disabled={loading}
                  onClick={() => doLogin(qa.email, qa.password)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all active:scale-95 disabled:opacity-50 ${qa.color}`}
                >
                  {qa.icon}
                  {qa.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mb-6">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
            <div className="relative flex justify-center"><span className="bg-background px-3 text-xs text-muted-foreground">ou entre manualmente</span></div>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); doLogin(email, password); }} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs text-muted-foreground uppercase tracking-wider">E-mail</Label>
              <Input id="email" type="email" placeholder="usuario@brtouch.com.br" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 bg-muted border-border" autoComplete="email" disabled={loading} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs text-muted-foreground uppercase tracking-wider">Senha</Label>
              <Input id="password" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 bg-muted border-border" autoComplete="current-password" disabled={loading} />
            </div>
            <Button type="submit" className="w-full h-[52px] text-sm font-semibold uppercase tracking-wider gap-2" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              Entrar
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
