import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ShoppingCart, Menu, X } from 'lucide-react';
import logo from '@/assets/logo-brtouch.jpg';
import { useCarrinho } from '@/contexts/CarrinhoContext';
import { useDemo } from '@/contexts/DemoContext';
import { useAuth } from '@/contexts/AuthContext';
import { Switch } from '@/components/ui/switch';
import AvatarMenu from '@/components/AvatarMenu';

const categories = [
  { label: 'MONITORES', path: '/produtos?cat=Monitores' },
  { label: 'IMPRESSORAS', path: '/produtos?cat=Impressoras' },
  { label: 'TOTENS', path: '/produtos?cat=Totens' },
  { label: 'PERIFÉRICOS', path: '/produtos?cat=Periféricos' },
];

export default function ClientLayout() {
  const { totalItens } = useCarrinho();
  const { demoMode, toggleDemo } = useDemo();
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Navbar */}
      <header className="sticky top-0 z-50 h-14 md:h-16 flex items-center justify-between px-4 md:px-6 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center gap-3 md:gap-6">
          <button onClick={() => setMobileOpen(true)} className="md:hidden p-1.5 rounded-lg hover:bg-muted">
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="BR Touch" className="h-8 w-8 md:h-10 md:w-10 rounded-lg object-cover" />
          </Link>
          <nav className="hidden md:flex items-center gap-5">
            <Link to="/produtos" className={`text-label transition-colors duration-300 ${location.pathname === '/produtos' ? 'text-primary' : 'text-muted-foreground hover:text-primary'}`}>
              CATÁLOGO
            </Link>
            {categories.map((cat) => (
              <Link key={cat.label} to={cat.path} className="text-label text-muted-foreground hover:text-primary transition-colors duration-300">
                {cat.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3 md:gap-4">
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Demo</span>
            <Switch checked={demoMode} onCheckedChange={toggleDemo} />
          </div>
          <Link to="/carrinho" className="relative text-muted-foreground hover:text-foreground transition-colors">
            <ShoppingCart className="h-5 w-5" />
            {totalItens > 0 && (
              <span className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                {totalItens}
              </span>
            )}
          </Link>
          {isAuthenticated ? (
            <AvatarMenu variant="client" />
          ) : (
            <Link to="/admin/login" className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-lg border border-border hover:bg-muted">
              Entrar
            </Link>
          )}
        </div>
      </header>

      {/* Mobile menu overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] md:hidden">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-card border-r border-border flex flex-col p-4">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <img src={logo} alt="BR Touch" className="w-9 h-9 rounded-lg object-cover" />
                <span className="font-display font-bold text-lg">BR Touch</span>
              </div>
              <button onClick={() => setMobileOpen(false)} className="p-2 rounded-lg hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1">
              <Link to="/produtos" onClick={() => setMobileOpen(false)} className="block px-3 py-3 rounded-lg text-sm font-medium hover:bg-muted">
                CATÁLOGO
              </Link>
              {categories.map((cat) => (
                <Link key={cat.label} to={cat.path} onClick={() => setMobileOpen(false)} className="block px-3 py-3 rounded-lg text-sm text-muted-foreground hover:bg-muted">
                  {cat.label}
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-2 pt-4 border-t border-border">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Demo</span>
              <Switch checked={demoMode} onCheckedChange={toggleDemo} />
            </div>
          </aside>
        </div>
      )}

      {/* Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-muted py-8 md:py-12 px-4 md:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 md:gap-8">
          <div>
            <h3 className="font-display font-bold text-primary text-lg mb-3">BR TOUCH</h3>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-xs">
              Líder em soluções de hardware para autoatendimento e interatividade digital.
            </p>
          </div>
          <div>
            <h4 className="text-label text-muted-foreground mb-3">EMPRESA</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link to="#" className="hover:text-foreground transition-colors">Sobre Nós</Link></li>
              <li><Link to="#" className="hover:text-foreground transition-colors">FAQ</Link></li>
              <li><Link to="/produtos" className="hover:text-foreground transition-colors">Catálogo</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-label text-muted-foreground mb-3">LEGAL</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link to="#" className="hover:text-foreground transition-colors">Privacidade</Link></li>
              <li><Link to="#" className="hover:text-foreground transition-colors">Termos de Uso</Link></li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-8 pt-4 border-t border-border text-xs text-muted-foreground">
          © 2026 BR TOUCH. PRECISION ENGINEERED.
        </div>
      </footer>
    </div>
  );
}
