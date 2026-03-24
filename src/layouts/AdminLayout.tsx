import { useState } from "react";
import { Link, useLocation, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Wrench,
  ShoppingCart,
  Store,
  LogOut,
  Code2,
  Bell,
  ClipboardList,
  Monitor,
  
  X,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Boxes,
  Gauge,
  Users,
  UserCircle,
  PackagePlus,
} from "lucide-react";
import logo from "@/assets/logo-brtouch.jpg";
import { useAuth } from "@/contexts/AuthContext";
import { ADMIN_ROUTES_BY_ROLE } from "@/types/auth";
import ThemeToggle from "@/components/ThemeToggle";
import AvatarMenu from "@/components/AvatarMenu";

interface NavItem {
  title: string;
  icon: React.ElementType;
  path: string;
  group: string | null;
  mobileBottom?: boolean;
}

const navItems: NavItem[] = [
  { title: "Dashboard",     icon: LayoutDashboard, path: "/admin",                 group: null,          mobileBottom: true },
  { title: "Painel Técnico",icon: Gauge,           path: "/admin/tecnico",          group: null,          mobileBottom: true },
  { title: "OS / Reparo",   icon: Wrench,          path: "/admin/assistencia",      group: "Operacional", mobileBottom: false },
  { title: "Entrada Itens", icon: ClipboardList,    path: "/admin/itens",            group: "Operacional", mobileBottom: false },
  { title: "Totem",         icon: Monitor,          path: "/totem",                  group: "Operacional", mobileBottom: false },
  { title: "Lotes",         icon: PackagePlus,      path: "/admin/lotes",            group: "Operacional", mobileBottom: false },
  { title: "Estoque",       icon: Package,          path: "/admin/estoque",          group: "Estoque",     mobileBottom: true },
  { title: "Peças",         icon: Boxes,            path: "/admin/pecas",            group: "Estoque",     mobileBottom: false },
  { title: "Pedidos",       icon: ShoppingCart,      path: "/admin/pedidos",          group: "Loja",        mobileBottom: false },
  { title: "E-commerce",    icon: Store,             path: "/admin/ecommerce",        group: "Loja",        mobileBottom: false },
  { title: "Usuários",      icon: Users,             path: "/admin/usuarios",         group: "Sistema",     mobileBottom: false },
  { title: "Meu Perfil",    icon: UserCircle,        path: "/admin/perfil",           group: "Sistema",     mobileBottom: false },
  { title: "Dev Panel",     icon: Code2,             path: "/admin/dev",              group: null,          mobileBottom: false },
];

// Mobile bottom nav: Dashboard, Estoque, OS, Totem, Mais
const MOBILE_BOTTOM_ITEMS = ["Dashboard", "Estoque", "Totem"];

const GROUPS = ["Operacional", "Estoque", "Loja", "Sistema"];

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const allowedRoutes = profile ? ADMIN_ROUTES_BY_ROLE[profile.tipo_usuario] : [];
  const visibleNav = navItems.filter((item) => allowedRoutes.includes(item.path));

  const isActive = (path: string) => {
    if (path === "/admin") return location.pathname === "/admin";
    return location.pathname.startsWith(path);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/admin/login", { replace: true });
  };

  const ungrouped = visibleNav.filter((i) => !i.group);
  const devItem = ungrouped.find((i) => i.path === "/admin/dev");
  const dashItems = ungrouped.filter((i) => i.path === "/admin" || i.path === "/admin/tecnico");

  const mobileBottomNav = visibleNav.filter((i) => MOBILE_BOTTOM_ITEMS.includes(i.title));
  const moreMenuItems = visibleNav;

  const sidebarW = collapsed ? "w-[68px]" : "w-64";

  return (
    <div className="flex h-screen bg-background text-foreground">
      {/* ===== SIDEBAR (desktop) ===== */}
      <aside className={`${sidebarW} fixed left-0 h-full bg-card border-r border-border flex-col hidden md:flex z-40 transition-all duration-300`}>
        {/* Logo */}
        <div className="p-4 flex items-center gap-3">
          <Link to="/admin" className="flex items-center gap-3 hover:opacity-80 transition-opacity min-w-0">
            <img src={logo} alt="BR Touch" className="w-9 h-9 rounded-lg shadow-md object-cover flex-shrink-0" />
            {!collapsed && <span className="font-display font-bold text-lg tracking-tight text-foreground truncate">BR Touch</span>}
          </Link>
        </div>

        <nav className="flex-1 px-2 space-y-0.5 overflow-y-auto mt-2">
          {/* Dashboard items */}
          {dashItems.map((dashItem) => (
            <Link
              key={dashItem.path}
              to={dashItem.path}
              title={dashItem.title}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                isActive(dashItem.path)
                  ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <dashItem.icon className="h-5 w-5 flex-shrink-0" />
              {!collapsed && <span className="text-sm">{dashItem.title}</span>}
            </Link>
          ))}

          {/* Grouped */}
          {GROUPS.map((group) => {
            const items = visibleNav.filter((i) => i.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="pt-4">
                {!collapsed && (
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 px-3 mb-1.5">
                    {group}
                  </p>
                )}
                {items.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    title={item.title}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                      isActive(item.path)
                        ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                    {!collapsed && <span className="text-sm">{item.title}</span>}
                  </Link>
                ))}
              </div>
            );
          })}

          {/* Dev */}
          {devItem && (
            <div className="pt-4">
              {!collapsed && (
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 px-3 mb-1.5">
                  Dev
                </p>
              )}
              <Link
                to={devItem.path}
                title={devItem.title}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                  isActive(devItem.path)
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <devItem.icon className="h-5 w-5 flex-shrink-0" />
                {!collapsed && <span className="text-sm">{devItem.title}</span>}
              </Link>
            </div>
          )}
        </nav>

        {/* Bottom: collapse toggle + logout */}
        <div className="p-3 border-t border-border space-y-1">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors w-full"
          >
            {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
            {!collapsed && <span className="text-sm">Recolher</span>}
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-destructive hover:bg-destructive/10 transition-colors w-full"
          >
            <LogOut className="h-5 w-5 flex-shrink-0" />
            {!collapsed && <span className="text-sm font-medium">Sair</span>}
          </button>
        </div>
      </aside>


      {/* ===== MAIN ===== */}
      <div className={`flex-1 ${collapsed ? 'md:ml-[68px]' : 'md:ml-64'} flex flex-col transition-all duration-300 pb-16 md:pb-0`}>
        {/* Top header */}
        <header className={`fixed top-0 right-0 ${collapsed ? 'md:left-[68px]' : 'md:left-64'} left-0 z-30 bg-card/90 backdrop-blur-xl border-b border-border px-4 md:px-6 py-3 flex justify-between items-center transition-all duration-300`}>
          <div className="flex items-center gap-3">
            {/* Mobile logo */}
            <Link to="/admin" className="p-1 md:hidden">
              <img src={logo} alt="BR Touch" className="w-8 h-8 rounded-lg object-cover" />
            </Link>
            {profile && (
              <div className="hidden sm:block">
                <p className="text-sm font-semibold text-foreground font-display">{profile.nome}</p>
                <p className="text-[10px] text-muted-foreground capitalize">{profile.tipo_usuario}</p>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <button className="p-2 text-muted-foreground hover:bg-muted rounded-lg transition-colors">
              <Bell className="h-5 w-5" />
            </button>
            <AvatarMenu variant="admin" />
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto pt-16 bg-background">
          <Outlet />
        </main>
      </div>

      {/* ===== MOBILE BOTTOM NAV ===== */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-card/95 backdrop-blur-xl border-t border-border">
        <div className="flex items-stretch">
          {mobileBottomNav.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition-colors ${
                isActive(item.path)
                  ? "text-primary"
                  : "text-muted-foreground"
              }`}
            >
              <item.icon className="h-5 w-5" />
              <span className="text-[10px] font-medium">{item.title}</span>
            </Link>
          ))}
          {/* OS shortcut */}
          {visibleNav.find(i => i.path === '/admin/assistencia') && (
            <Link
              to="/admin/assistencia"
              className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition-colors ${
                isActive('/admin/assistencia') ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <Wrench className="h-5 w-5" />
              <span className="text-[10px] font-medium">OS</span>
            </Link>
          )}
          {/* More - floating popover */}
          <div className="flex-1 relative">
            <button
              onClick={() => setMoreMenuOpen(!moreMenuOpen)}
              className="w-full flex flex-col items-center justify-center py-2 gap-0.5 text-muted-foreground"
            >
              {moreMenuOpen ? <X className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
              <span className="text-[10px] font-medium">Mais</span>
            </button>
            {moreMenuOpen && (
              <div
                className="absolute bottom-full right-0 mb-2 flex flex-col items-end gap-1 animate-in fade-in slide-in-from-bottom-2 duration-200"
                style={{ maxHeight: '60vh', overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                <style>{`.more-float::-webkit-scrollbar { display: none; }`}</style>
                <div className="more-float flex flex-col items-end gap-1">
                  {moreMenuItems.map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setMoreMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-4 py-2.5 rounded-full shadow-lg backdrop-blur-md transition-all ${
                        isActive(item.path)
                          ? "bg-primary text-primary-foreground font-semibold"
                          : "bg-card/90 text-foreground hover:bg-muted"
                      }`}
                    >
                      <item.icon className="h-4 w-4 flex-shrink-0" />
                      <span className="text-sm whitespace-nowrap">{item.title}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>
    </div>
  );
}
