
-- ============================================================
-- TABLE: pedidos
-- ============================================================
CREATE TABLE public.pedidos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  cliente_id UUID REFERENCES auth.users(id),
  numero_pedido TEXT NOT NULL,
  cliente_nome TEXT NOT NULL DEFAULT '',
  cliente_email TEXT,
  status_pedido public.status_pedido NOT NULL DEFAULT 'pendente',
  status_pagamento public.status_pagamento NOT NULL DEFAULT 'pendente',
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  desconto NUMERIC(12,2) NOT NULL DEFAULT 0,
  frete NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  lucro_bruto NUMERIC(12,2) NOT NULL DEFAULT 0,
  lucro_liquido NUMERIC(12,2) NOT NULL DEFAULT 0,
  lucro_empresa NUMERIC(12,2) NOT NULL DEFAULT 0,
  endereco_entrega JSONB,
  metodo_pagamento TEXT,
  gateway_transacao TEXT,
  cod_transacao TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(empresa_id, numero_pedido)
);
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_pedidos_updated_at BEFORE UPDATE ON public.pedidos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_pedidos_empresa ON public.pedidos(empresa_id);
CREATE INDEX idx_pedidos_cliente ON public.pedidos(cliente_id);
CREATE INDEX idx_pedidos_status ON public.pedidos(status_pedido);

-- Clientes veem seus próprios pedidos, admin vê todos da empresa
CREATE POLICY "Clientes can view own pedidos" ON public.pedidos FOR SELECT TO authenticated
  USING (cliente_id = auth.uid());
CREATE POLICY "Empresa admin can view all pedidos" ON public.pedidos FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'dev')));
CREATE POLICY "Authorized can manage pedidos" ON public.pedidos FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev')));
-- Clientes podem criar pedidos
CREATE POLICY "Clientes can create pedidos" ON public.pedidos FOR INSERT TO authenticated
  WITH CHECK (cliente_id = auth.uid());

-- ============================================================
-- TABLE: pedido_itens
-- ============================================================
CREATE TABLE public.pedido_itens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pedido_id UUID REFERENCES public.pedidos(id) ON DELETE CASCADE NOT NULL,
  produto_id UUID REFERENCES public.produtos(id) NOT NULL,
  nome_snapshot TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL,
  preco_snapshot NUMERIC(12,2) NOT NULL,
  custo_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0,
  quantidade INTEGER NOT NULL DEFAULT 1,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.pedido_itens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View pedido_itens via pedido" ON public.pedido_itens FOR SELECT TO authenticated
  USING (pedido_id IN (SELECT pd.id FROM public.pedidos pd WHERE pd.cliente_id = auth.uid() OR pd.empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid())));
CREATE POLICY "Insert pedido_itens" ON public.pedido_itens FOR INSERT TO authenticated
  WITH CHECK (pedido_id IN (SELECT pd.id FROM public.pedidos pd WHERE pd.cliente_id = auth.uid()));

-- ============================================================
-- TABLE: carrinhos
-- ============================================================
CREATE TABLE public.carrinhos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  cliente_id UUID REFERENCES auth.users(id) NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.carrinhos ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_carrinhos_updated_at BEFORE UPDATE ON public.carrinhos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Clientes can manage own carrinho" ON public.carrinhos FOR ALL TO authenticated
  USING (cliente_id = auth.uid())
  WITH CHECK (cliente_id = auth.uid());

-- ============================================================
-- TABLE: carrinho_itens
-- ============================================================
CREATE TABLE public.carrinho_itens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  carrinho_id UUID REFERENCES public.carrinhos(id) ON DELETE CASCADE NOT NULL,
  produto_id UUID REFERENCES public.produtos(id) NOT NULL,
  quantidade INTEGER NOT NULL DEFAULT 1 CHECK (quantidade > 0),
  preco_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.carrinho_itens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clientes can manage own carrinho_itens" ON public.carrinho_itens FOR ALL TO authenticated
  USING (carrinho_id IN (SELECT c.id FROM public.carrinhos c WHERE c.cliente_id = auth.uid()))
  WITH CHECK (carrinho_id IN (SELECT c.id FROM public.carrinhos c WHERE c.cliente_id = auth.uid()));

-- ============================================================
-- TABLE: pagamentos
-- ============================================================
CREATE TABLE public.pagamentos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pedido_id UUID REFERENCES public.pedidos(id) NOT NULL,
  metodo TEXT NOT NULL,
  gateway TEXT,
  cod_transacao TEXT,
  valor NUMERIC(12,2) NOT NULL,
  status public.status_pagamento NOT NULL DEFAULT 'pendente',
  dados_gateway JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.pagamentos ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_pagamentos_updated_at BEFORE UPDATE ON public.pagamentos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "View pagamentos via pedido" ON public.pagamentos FOR SELECT TO authenticated
  USING (pedido_id IN (SELECT pd.id FROM public.pedidos pd WHERE pd.cliente_id = auth.uid() OR pd.empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid())));

-- ============================================================
-- TABLE: comissoes_dev
-- ============================================================
CREATE TABLE public.comissoes_dev (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pedido_id UUID REFERENCES public.pedidos(id) NOT NULL UNIQUE,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  valor_pedido NUMERIC(12,2) NOT NULL,
  taxa_comissao NUMERIC(5,2) NOT NULL,
  valor_comissao NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.comissoes_dev ENABLE ROW LEVEL SECURITY;

-- Somente dev pode ver comissões
CREATE POLICY "Dev can view all comissoes" ON public.comissoes_dev FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'dev'));
CREATE POLICY "System can insert comissoes" ON public.comissoes_dev FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'dev') OR public.has_role(auth.uid(), 'admin'));

-- ============================================================
-- TABLE: alertas
-- ============================================================
CREATE TABLE public.alertas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  tipo public.tipo_alerta NOT NULL,
  descricao TEXT NOT NULL,
  prioridade public.prioridade_alerta NOT NULL DEFAULT 'media',
  produto_id UUID REFERENCES public.produtos(id),
  peca_id UUID REFERENCES public.estoque_pecas(id),
  resolvido BOOLEAN NOT NULL DEFAULT false,
  resolvido_por UUID REFERENCES auth.users(id),
  resolvido_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.alertas ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_alertas_empresa ON public.alertas(empresa_id);
CREATE INDEX idx_alertas_resolvido ON public.alertas(resolvido);

CREATE POLICY "Empresa members can view alertas" ON public.alertas FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Admin can manage alertas" ON public.alertas FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev')));

-- ============================================================
-- TABLE: logs_acesso
-- ============================================================
CREATE TABLE public.logs_acesso (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id),
  usuario_id UUID REFERENCES auth.users(id),
  acao TEXT NOT NULL,
  detalhes JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.logs_acesso ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can view logs" ON public.logs_acesso FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'dev')));
CREATE POLICY "System can insert logs" ON public.logs_acesso FOR INSERT TO authenticated
  WITH CHECK (true);

-- ============================================================
-- TABLE: lotes (entrada em lote)
-- ============================================================
CREATE TABLE public.lotes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  fornecedor TEXT,
  quantidade_total INTEGER NOT NULL DEFAULT 0,
  custo_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  notas TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.lotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Empresa members can view lotes" ON public.lotes FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Authorized can manage lotes" ON public.lotes FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'dev')));

-- FK from itens.lote_id to lotes
ALTER TABLE public.itens ADD CONSTRAINT fk_itens_lote FOREIGN KEY (lote_id) REFERENCES public.lotes(id);
