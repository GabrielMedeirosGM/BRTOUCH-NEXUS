import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { CarrinhoProvider } from "@/contexts/CarrinhoContext";
import { DemoProvider } from "@/contexts/DemoContext";
import AuthGuard from "@/components/AuthGuard";

import AdminLayout from "@/layouts/AdminLayout";
import ClientLayout from "@/layouts/ClientLayout";

import AdminDashboard from "@/pages/admin/AdminDashboard";
import TecnicoDashboard from "@/pages/admin/TecnicoDashboard";
import AdminEstoque from "@/pages/admin/AdminEstoque";
import AdminAssistencia from "@/pages/admin/AdminAssistencia";
import AdminPedidos from "@/pages/admin/AdminPedidos";
import AdminEcommerce from "@/pages/admin/AdminEcommerce";
import AdminLogin from "@/pages/admin/AdminLogin";
import AdminDev from "@/pages/admin/AdminDev";
import AdminItens from "@/pages/admin/AdminItens";
import AdminPecas from "@/pages/admin/AdminPecas";
import AdminUsuarios from "@/pages/admin/AdminUsuarios";
import AdminPerfil from "@/pages/admin/AdminPerfil";
import AdminLotes from "@/pages/admin/AdminLotes";

import ClientHome from "@/pages/client/ClientHome";
import ClientProdutos from "@/pages/client/ClientProdutos";
import ClientProdutoDetalhe from "@/pages/client/ClientProdutoDetalhe";
import ClientCarrinho from "@/pages/client/ClientCarrinho";
import ClientCheckout from "@/pages/client/ClientCheckout";
import ClienteDashboard from "@/pages/client/ClienteDashboard";

import TotemIndex from "@/pages/totem/TotemIndex";
import TotemHistorico from "@/pages/admin/TotemHistorico";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
        <AuthProvider>
          <DemoProvider>
          <CarrinhoProvider>
            <Routes>
              {/* Client (e-commerce) */}
              <Route element={<ClientLayout />}>
                <Route path="/" element={<ClientHome />} />
                <Route path="/produtos" element={<ClientProdutos />} />
                <Route path="/produto/:id" element={<ClientProdutoDetalhe />} />
                <Route path="/carrinho" element={<ClientCarrinho />} />
                <Route path="/checkout" element={<ClientCheckout />} />
                <Route path="/minha-conta" element={<ClienteDashboard />} />
              </Route>

              {/* Admin Login (public) */}
              <Route path="/admin/login" element={<AdminLogin />} />

              {/* Admin (ERP) — protected */}
              <Route
                path="/admin"
                element={
                  <AuthGuard allowedRoles={['admin', 'operador', 'tecnico', 'dev']}>
                    <AdminLayout />
                  </AuthGuard>
                }
              >
                <Route index element={
                  <AuthGuard allowedRoles={['admin', 'dev']}>
                    <AdminDashboard />
                  </AuthGuard>
                } />
                <Route path="tecnico" element={
                  <AuthGuard allowedRoles={['tecnico', 'admin', 'dev']}>
                    <TecnicoDashboard />
                  </AuthGuard>
                } />
                <Route path="estoque" element={
                  <AuthGuard allowedRoles={['admin', 'operador', 'tecnico', 'dev']}>
                    <AdminEstoque />
                  </AuthGuard>
                } />
                <Route path="assistencia" element={
                  <AuthGuard allowedRoles={['admin', 'tecnico', 'dev']}>
                    <AdminAssistencia />
                  </AuthGuard>
                } />
                <Route path="pedidos" element={
                  <AuthGuard allowedRoles={['admin', 'dev']}>
                    <AdminPedidos />
                  </AuthGuard>
                } />
                <Route path="ecommerce" element={
                  <AuthGuard allowedRoles={['admin', 'operador', 'tecnico', 'dev']}>
                    <AdminEcommerce />
                  </AuthGuard>
                } />
                <Route path="itens" element={
                  <AuthGuard allowedRoles={['admin', 'operador', 'dev']}>
                    <AdminItens />
                  </AuthGuard>
                } />
                <Route path="pecas" element={
                  <AuthGuard allowedRoles={['admin', 'operador', 'tecnico', 'dev']}>
                    <AdminPecas />
                  </AuthGuard>
                } />
                <Route path="dev" element={
                  <AuthGuard allowedRoles={['dev']}>
                    <AdminDev />
                  </AuthGuard>
                } />
                <Route path="totem/historico" element={
                  <AuthGuard allowedRoles={['admin', 'tecnico', 'dev']}>
                    <TotemHistorico />
                  </AuthGuard>
                } />
                <Route path="usuarios" element={
                  <AuthGuard allowedRoles={['admin', 'dev']}>
                    <AdminUsuarios />
                  </AuthGuard>
                } />
                <Route path="perfil" element={
                  <AuthGuard allowedRoles={['admin', 'operador', 'tecnico', 'dev']}>
                    <AdminPerfil />
                  </AuthGuard>
                } />
                <Route path="lotes" element={
                  <AuthGuard allowedRoles={['admin', 'operador', 'dev']}>
                    <AdminLotes />
                  </AuthGuard>
                } />
              </Route>

              {/* Totem — own login, no AuthGuard */}
              <Route path="/totem" element={<TotemIndex />} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </CarrinhoProvider>
          </DemoProvider>
        </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
