
-- ============================================================
-- ENUMS
-- ============================================================
CREATE TYPE public.tipo_usuario AS ENUM ('admin', 'operador', 'tecnico', 'cliente', 'dev');
CREATE TYPE public.status_usuario AS ENUM ('ativo', 'inativo', 'bloqueado');
CREATE TYPE public.estado_item AS ENUM ('em_triagem', 'funcional', 'em_reparo', 'reparado', 'sem_viabilidade', 'desmontado');
CREATE TYPE public.tipo_entrada AS ENUM ('unidade', 'lote');
CREATE TYPE public.estado_entrada AS ENUM ('funcional', 'defeito_leve', 'defeito_grave', 'desconhecido');
CREATE TYPE public.categoria_item AS ENUM ('cpu', 'monitor', 'impressora', 'totem', 'periferico', 'outro');
CREATE TYPE public.recomendacao_decisao AS ENUM ('vender', 'promover', 'reparar', 'ajustar_preco', 'desmontar');
CREATE TYPE public.tipo_movimentacao AS ENUM ('entrada', 'saida', 'reserva', 'cancelamento_reserva', 'ajuste');
CREATE TYPE public.referencia_tipo AS ENUM ('pedido', 'os', 'desmontagem', 'ajuste', 'totem', 'entrada_lote');
CREATE TYPE public.status_os AS ENUM ('aberta', 'em_diagnostico', 'em_reparo', 'aguardando_peca', 'concluida', 'cancelada');
CREATE TYPE public.resultado_os AS ENUM ('reparado', 'nao_reparado', 'parcial');
CREATE TYPE public.status_peca_os AS ENUM ('reservada', 'utilizada', 'devolvida');
CREATE TYPE public.status_desmontagem AS ENUM ('em_andamento', 'concluida');
CREATE TYPE public.status_peca_desmontagem AS ENUM ('aprovada', 'reprovada', 'descartada');
CREATE TYPE public.status_pedido AS ENUM ('pendente', 'confirmado', 'cancelado', 'enviado', 'entregue');
CREATE TYPE public.status_pagamento AS ENUM ('pendente', 'pago', 'falhou', 'reembolsado');
CREATE TYPE public.tipo_alerta AS ENUM ('produto_parado', 'estoque_baixo', 'falta_peca', 'score_critico');
CREATE TYPE public.prioridade_alerta AS ENUM ('baixa', 'media', 'alta', 'critica');

-- ============================================================
-- FUNCTION: update_updated_at_column
-- ============================================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- ============================================================
-- TABLE: empresas
-- ============================================================
CREATE TABLE public.empresas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  cnpj TEXT UNIQUE,
  taxa_comissao NUMERIC(5,2) NOT NULL DEFAULT 15.00,
  status public.status_usuario NOT NULL DEFAULT 'ativo',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.empresas ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_empresas_updated_at BEFORE UPDATE ON public.empresas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- TABLE: user_roles (seguindo padrão de segurança Lovable)
-- ============================================================
CREATE TYPE public.app_role AS ENUM ('admin', 'operador', 'tecnico', 'cliente', 'dev');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

-- Users can read their own roles
CREATE POLICY "Users can view own roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================
-- TABLE: profiles (perfil do usuário)
-- ============================================================
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  empresa_id UUID REFERENCES public.empresas(id),
  nome TEXT NOT NULL DEFAULT '',
  email TEXT,
  tipo_usuario public.tipo_usuario NOT NULL DEFAULT 'cliente',
  status public.status_usuario NOT NULL DEFAULT 'ativo',
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Profiles RLS
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all profiles in empresa" ON public.profiles FOR SELECT TO authenticated
  USING (
    empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid())
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev'))
  );

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, nome, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'nome', NEW.raw_user_meta_data->>'full_name', ''), NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- TABLE: categorias
-- ============================================================
CREATE TABLE public.categorias (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  nome TEXT NOT NULL,
  slug TEXT NOT NULL,
  descricao TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(empresa_id, slug)
);
ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view categorias of own empresa" ON public.categorias FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Admins can manage categorias" ON public.categorias FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev')));

-- ============================================================
-- TABLE: produtos
-- ============================================================
CREATE TABLE public.produtos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  categoria_id UUID REFERENCES public.categorias(id),
  item_id UUID,
  nome TEXT NOT NULL,
  descricao TEXT,
  sku TEXT NOT NULL,
  preco NUMERIC(12,2) NOT NULL DEFAULT 0,
  custo NUMERIC(12,2) NOT NULL DEFAULT 0,
  custo_reparo NUMERIC(12,2) NOT NULL DEFAULT 0,
  estado public.estado_item NOT NULL DEFAULT 'funcional',
  imagem_url TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  destaque BOOLEAN NOT NULL DEFAULT false,
  score NUMERIC(8,2) DEFAULT 0,
  recomendacao public.recomendacao_decisao DEFAULT 'vender',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(empresa_id, sku)
);
ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_produtos_updated_at BEFORE UPDATE ON public.produtos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Produtos visíveis para catálogo público (ativos) e para membros da empresa
CREATE POLICY "Public can view active produtos" ON public.produtos FOR SELECT USING (ativo = true);
CREATE POLICY "Empresa members can view all produtos" ON public.produtos FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Admins can manage produtos" ON public.produtos FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'dev')));

-- ============================================================
-- TABLE: estoque
-- ============================================================
CREATE TABLE public.estoque (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  produto_id UUID REFERENCES public.produtos(id) NOT NULL UNIQUE,
  qtd_atual INTEGER NOT NULL DEFAULT 0 CHECK (qtd_atual >= 0),
  qtd_reservada INTEGER NOT NULL DEFAULT 0 CHECK (qtd_reservada >= 0),
  qtd_minima INTEGER NOT NULL DEFAULT 1,
  local_armazem TEXT DEFAULT 'principal',
  tempo_estoque_dias INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (qtd_reservada <= qtd_atual)
);
ALTER TABLE public.estoque ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_estoque_updated_at BEFORE UPDATE ON public.estoque FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Empresa members can view estoque" ON public.estoque FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Authorized users can manage estoque" ON public.estoque FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'dev')));

-- ============================================================
-- TABLE: movimentacoes_estoque
-- ============================================================
CREATE TABLE public.movimentacoes_estoque (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  entidade_tipo TEXT NOT NULL DEFAULT 'produto',
  entidade_id UUID NOT NULL,
  tipo public.tipo_movimentacao NOT NULL,
  quantidade INTEGER NOT NULL,
  motivo TEXT NOT NULL,
  referencia_tipo public.referencia_tipo,
  referencia_id UUID,
  usuario_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.movimentacoes_estoque ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Empresa members can view movimentacoes" ON public.movimentacoes_estoque FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Authorized users can insert movimentacoes" ON public.movimentacoes_estoque FOR INSERT TO authenticated
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));

-- Index for performance
CREATE INDEX idx_movimentacoes_entidade ON public.movimentacoes_estoque(entidade_id, entidade_tipo);
CREATE INDEX idx_movimentacoes_referencia ON public.movimentacoes_estoque(referencia_id);
CREATE INDEX idx_estoque_empresa ON public.estoque(empresa_id);
CREATE INDEX idx_produtos_empresa ON public.produtos(empresa_id);
CREATE INDEX idx_produtos_categoria ON public.produtos(categoria_id);
CREATE INDEX idx_profiles_empresa ON public.profiles(empresa_id);
