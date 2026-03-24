
-- ============================================================
-- FIX: RLS policies for empresas
-- ============================================================
CREATE POLICY "Members can view own empresa" ON public.empresas FOR SELECT TO authenticated
  USING (id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Devs can view all empresas" ON public.empresas FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'dev'));

-- ============================================================
-- TABLE: itens (equipamentos recebidos)
-- ============================================================
CREATE TABLE public.itens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  categoria public.categoria_item NOT NULL,
  tipo_entrada public.tipo_entrada NOT NULL DEFAULT 'unidade',
  marca TEXT,
  modelo TEXT,
  sku_item TEXT NOT NULL,
  numero_serie TEXT,
  estado_entrada public.estado_entrada NOT NULL DEFAULT 'desconhecido',
  estado_atual public.estado_item NOT NULL DEFAULT 'em_triagem',
  custo_aquisicao NUMERIC(12,2) NOT NULL DEFAULT 0,
  fornecedor TEXT,
  lote_id UUID,
  notas_triagem TEXT,
  triagem_concluida BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.itens ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_itens_updated_at BEFORE UPDATE ON public.itens FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_itens_empresa ON public.itens(empresa_id);
CREATE INDEX idx_itens_estado ON public.itens(estado_atual);

CREATE POLICY "Empresa members can view itens" ON public.itens FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Authorized can manage itens" ON public.itens FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'dev')));

-- Add FK from produtos.item_id to itens
ALTER TABLE public.produtos ADD CONSTRAINT fk_produtos_item FOREIGN KEY (item_id) REFERENCES public.itens(id);

-- ============================================================
-- TABLE: estoque_pecas
-- ============================================================
CREATE TABLE public.estoque_pecas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  nome TEXT NOT NULL,
  sku TEXT NOT NULL,
  descricao TEXT,
  qtd_atual INTEGER NOT NULL DEFAULT 0 CHECK (qtd_atual >= 0),
  qtd_reservada INTEGER NOT NULL DEFAULT 0 CHECK (qtd_reservada >= 0),
  qtd_minima INTEGER NOT NULL DEFAULT 1,
  custo_unitario NUMERIC(12,2) NOT NULL DEFAULT 0,
  local_armazem TEXT DEFAULT 'pecas',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(empresa_id, sku),
  CHECK (qtd_reservada <= qtd_atual)
);
ALTER TABLE public.estoque_pecas ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_estoque_pecas_updated_at BEFORE UPDATE ON public.estoque_pecas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Empresa members can view pecas" ON public.estoque_pecas FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Authorized can manage pecas" ON public.estoque_pecas FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')));

-- ============================================================
-- TABLE: ordens_servico
-- ============================================================
CREATE TABLE public.ordens_servico (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  item_id UUID REFERENCES public.itens(id) NOT NULL,
  numero_os TEXT NOT NULL,
  tecnico_id UUID REFERENCES auth.users(id),
  status public.status_os NOT NULL DEFAULT 'aberta',
  resultado public.resultado_os,
  diagnostico TEXT,
  solucao TEXT,
  custo_total NUMERIC(12,2) DEFAULT 0,
  data_inicio TIMESTAMPTZ,
  data_conclusao TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(empresa_id, numero_os)
);
ALTER TABLE public.ordens_servico ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_os_updated_at BEFORE UPDATE ON public.ordens_servico FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_os_empresa ON public.ordens_servico(empresa_id);
CREATE INDEX idx_os_tecnico ON public.ordens_servico(tecnico_id);
CREATE INDEX idx_os_status ON public.ordens_servico(status);

CREATE POLICY "Empresa members can view OS" ON public.ordens_servico FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Tecnico and admin can manage OS" ON public.ordens_servico FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')));

-- ============================================================
-- TABLE: os_pecas (peças usadas em OS)
-- ============================================================
CREATE TABLE public.os_pecas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  os_id UUID REFERENCES public.ordens_servico(id) NOT NULL,
  peca_id UUID REFERENCES public.estoque_pecas(id) NOT NULL,
  qtd_reservada INTEGER NOT NULL DEFAULT 0,
  qtd_utilizada INTEGER NOT NULL DEFAULT 0,
  status public.status_peca_os NOT NULL DEFAULT 'reservada',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.os_pecas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Empresa members can view os_pecas" ON public.os_pecas FOR SELECT TO authenticated
  USING (os_id IN (SELECT o.id FROM public.ordens_servico o WHERE o.empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid())));
CREATE POLICY "Tecnico can manage os_pecas" ON public.os_pecas FOR ALL TO authenticated
  USING (os_id IN (SELECT o.id FROM public.ordens_servico o WHERE o.empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid())) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (os_id IN (SELECT o.id FROM public.ordens_servico o WHERE o.empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid())) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')));

-- ============================================================
-- TABLE: desmontagens
-- ============================================================
CREATE TABLE public.desmontagens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  item_id UUID REFERENCES public.itens(id) NOT NULL,
  status public.status_desmontagem NOT NULL DEFAULT 'em_andamento',
  valor_recuperado NUMERIC(12,2) NOT NULL DEFAULT 0,
  responsavel_id UUID REFERENCES auth.users(id),
  notas TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.desmontagens ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_desmontagens_updated_at BEFORE UPDATE ON public.desmontagens FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Empresa members can view desmontagens" ON public.desmontagens FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Authorized can manage desmontagens" ON public.desmontagens FOR ALL TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')));

-- ============================================================
-- TABLE: desmontagem_pecas
-- ============================================================
CREATE TABLE public.desmontagem_pecas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  desmontagem_id UUID REFERENCES public.desmontagens(id) NOT NULL,
  nome TEXT NOT NULL,
  sku TEXT,
  quantidade INTEGER NOT NULL DEFAULT 1,
  custo_estimado NUMERIC(12,2) NOT NULL DEFAULT 0,
  status public.status_peca_desmontagem NOT NULL DEFAULT 'aprovada',
  peca_estoque_id UUID REFERENCES public.estoque_pecas(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.desmontagem_pecas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Empresa members can view desmontagem_pecas" ON public.desmontagem_pecas FOR SELECT TO authenticated
  USING (desmontagem_id IN (SELECT d.id FROM public.desmontagens d WHERE d.empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid())));
CREATE POLICY "Authorized can manage desmontagem_pecas" ON public.desmontagem_pecas FOR ALL TO authenticated
  USING (desmontagem_id IN (SELECT d.id FROM public.desmontagens d WHERE d.empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid())) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')))
  WITH CHECK (desmontagem_id IN (SELECT d.id FROM public.desmontagens d WHERE d.empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid())) AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'operador') OR public.has_role(auth.uid(), 'tecnico') OR public.has_role(auth.uid(), 'dev')));

-- ============================================================
-- TABLE: decisoes_produto (histórico de decisões do motor)
-- ============================================================
CREATE TABLE public.decisoes_produto (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES public.empresas(id) NOT NULL,
  produto_id UUID REFERENCES public.produtos(id),
  item_id UUID REFERENCES public.itens(id),
  score NUMERIC(8,2) NOT NULL,
  recomendacao public.recomendacao_decisao NOT NULL,
  recomendacao_override public.recomendacao_decisao,
  motivo_override TEXT,
  decidido_por UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.decisoes_produto ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Empresa members can view decisoes" ON public.decisoes_produto FOR SELECT TO authenticated
  USING (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
CREATE POLICY "Authorized can insert decisoes" ON public.decisoes_produto FOR INSERT TO authenticated
  WITH CHECK (empresa_id IN (SELECT p.empresa_id FROM public.profiles p WHERE p.user_id = auth.uid()));
