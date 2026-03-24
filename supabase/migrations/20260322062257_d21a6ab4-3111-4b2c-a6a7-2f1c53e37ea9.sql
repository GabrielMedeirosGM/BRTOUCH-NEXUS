
-- 1. Tabela de sessões do Totem
CREATE TABLE IF NOT EXISTS public.totem_sessoes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id    UUID NOT NULL REFERENCES public.empresas(id),
  operador_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  aberta_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  encerrada_em  TIMESTAMPTZ,
  ativa         BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_totem_sessoes_empresa ON public.totem_sessoes(empresa_id);
CREATE INDEX IF NOT EXISTS idx_totem_sessoes_operador ON public.totem_sessoes(operador_id);
CREATE INDEX IF NOT EXISTS idx_totem_sessoes_ativa ON public.totem_sessoes(ativa);

-- 2. Tabela de retiradas do Totem
CREATE TABLE IF NOT EXISTS public.totem_retiradas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      UUID NOT NULL REFERENCES public.empresas(id),
  sessao_id       UUID NOT NULL REFERENCES public.totem_sessoes(id),
  operador_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo_item       TEXT NOT NULL CHECK (tipo_item IN ('produto', 'peca')),
  produto_id      UUID REFERENCES public.produtos(id),
  peca_id         UUID REFERENCES public.estoque_pecas(id),
  nome_item       TEXT NOT NULL,
  sku_item        TEXT NOT NULL,
  quantidade      INTEGER NOT NULL CHECK (quantidade > 0),
  motivo          TEXT NOT NULL,
  os_vinculada    TEXT,
  status          TEXT NOT NULL DEFAULT 'confirmada' CHECK (status IN ('confirmada', 'bloqueada', 'cancelada')),
  movimentacao_id UUID REFERENCES public.movimentacoes_estoque(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT check_produto_ou_peca CHECK (
    (produto_id IS NOT NULL AND peca_id IS NULL) OR
    (peca_id IS NOT NULL AND produto_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_totem_retiradas_empresa ON public.totem_retiradas(empresa_id);
CREATE INDEX IF NOT EXISTS idx_totem_retiradas_operador ON public.totem_retiradas(operador_id);
CREATE INDEX IF NOT EXISTS idx_totem_retiradas_created ON public.totem_retiradas(created_at DESC);

-- 3. RLS
ALTER TABLE public.totem_sessoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.totem_retiradas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Empresa members can view totem_sessoes"
  ON public.totem_sessoes FOR SELECT TO authenticated
  USING (empresa_id = public.get_user_empresa_id(auth.uid()));

CREATE POLICY "Authorized can insert totem_sessoes"
  ON public.totem_sessoes FOR INSERT TO authenticated
  WITH CHECK (empresa_id = public.get_user_empresa_id(auth.uid()));

CREATE POLICY "Authorized can update totem_sessoes"
  ON public.totem_sessoes FOR UPDATE TO authenticated
  USING (empresa_id = public.get_user_empresa_id(auth.uid()));

CREATE POLICY "Empresa members can view totem_retiradas"
  ON public.totem_retiradas FOR SELECT TO authenticated
  USING (empresa_id = public.get_user_empresa_id(auth.uid()));

CREATE POLICY "Authorized can insert totem_retiradas"
  ON public.totem_retiradas FOR INSERT TO authenticated
  WITH CHECK (empresa_id = public.get_user_empresa_id(auth.uid()));

-- 4. Função atômica de retirada de PRODUTO via Totem
CREATE OR REPLACE FUNCTION public.totem_retirar_produto(
  p_empresa_id    UUID,
  p_operador_id   UUID,
  p_sessao_id     UUID,
  p_produto_id    UUID,
  p_quantidade    INTEGER,
  p_motivo        TEXT,
  p_os_vinculada  TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_estoque       RECORD;
  v_produto       RECORD;
  v_disponivel    INTEGER;
  v_mov_id        UUID;
  v_retirada_id   UUID;
BEGIN
  SELECT id, nome, sku, ativo INTO v_produto
  FROM public.produtos
  WHERE id = p_produto_id AND empresa_id = p_empresa_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'Produto não encontrado');
  END IF;

  IF NOT v_produto.ativo THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'Produto inativo');
  END IF;

  SELECT id, qtd_atual, qtd_reservada, qtd_minima INTO v_estoque
  FROM public.estoque
  WHERE produto_id = p_produto_id AND empresa_id = p_empresa_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'Produto sem registro de estoque');
  END IF;

  v_disponivel := v_estoque.qtd_atual - v_estoque.qtd_reservada;

  IF v_disponivel < p_quantidade THEN
    INSERT INTO public.totem_retiradas (
      empresa_id, sessao_id, operador_id, tipo_item,
      produto_id, nome_item, sku_item,
      quantidade, motivo, os_vinculada, status
    ) VALUES (
      p_empresa_id, p_sessao_id, p_operador_id, 'produto',
      p_produto_id, v_produto.nome, v_produto.sku,
      p_quantidade, p_motivo, p_os_vinculada, 'bloqueada'
    );

    INSERT INTO public.alertas (
      empresa_id, produto_id, tipo, descricao, prioridade
    ) VALUES (
      p_empresa_id, p_produto_id, 'estoque_baixo',
      'Retirada bloqueada no Totem: estoque insuficiente para ' || v_produto.nome,
      'alta'
    );

    RETURN jsonb_build_object(
      'ok', false,
      'erro', 'Estoque insuficiente',
      'disponivel', v_disponivel,
      'solicitado', p_quantidade
    );
  END IF;

  UPDATE public.estoque
  SET qtd_atual = qtd_atual - p_quantidade
  WHERE id = v_estoque.id;

  INSERT INTO public.movimentacoes_estoque (
    empresa_id, entidade_tipo, entidade_id,
    tipo, quantidade, motivo,
    referencia_tipo, referencia_id, usuario_id
  ) VALUES (
    p_empresa_id, 'produto', p_produto_id,
    'saida', p_quantidade, p_motivo,
    'totem', p_sessao_id, p_operador_id
  ) RETURNING id INTO v_mov_id;

  INSERT INTO public.totem_retiradas (
    empresa_id, sessao_id, operador_id, tipo_item,
    produto_id, nome_item, sku_item,
    quantidade, motivo, os_vinculada, status, movimentacao_id
  ) VALUES (
    p_empresa_id, p_sessao_id, p_operador_id, 'produto',
    p_produto_id, v_produto.nome, v_produto.sku,
    p_quantidade, p_motivo, p_os_vinculada, 'confirmada', v_mov_id
  ) RETURNING id INTO v_retirada_id;

  IF (v_estoque.qtd_atual - p_quantidade) <= v_estoque.qtd_minima THEN
    INSERT INTO public.alertas (
      empresa_id, produto_id, tipo, descricao, prioridade
    ) VALUES (
      p_empresa_id, p_produto_id, 'estoque_baixo',
      v_produto.nome || ' atingiu o estoque mínimo após retirada no Totem',
      'alta'
    );
  END IF;

  INSERT INTO public.logs_acesso (usuario_id, empresa_id, acao, detalhes)
  VALUES (
    p_operador_id, p_empresa_id, 'TOTEM_RETIRADA',
    jsonb_build_object(
      'produto_id', p_produto_id,
      'produto_nome', v_produto.nome,
      'quantidade', p_quantidade,
      'motivo', p_motivo,
      'os_vinculada', p_os_vinculada,
      'retirada_id', v_retirada_id
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'retirada_id', v_retirada_id,
    'produto_nome', v_produto.nome,
    'sku', v_produto.sku,
    'quantidade', p_quantidade,
    'estoque_restante', v_estoque.qtd_atual - p_quantidade,
    'motivo', p_motivo,
    'operador_id', p_operador_id,
    'criado_em', NOW()
  );
END;
$$;

-- 5. Função atômica de retirada de PEÇA via Totem
CREATE OR REPLACE FUNCTION public.totem_retirar_peca(
  p_empresa_id    UUID,
  p_operador_id   UUID,
  p_sessao_id     UUID,
  p_peca_id       UUID,
  p_quantidade    INTEGER,
  p_motivo        TEXT,
  p_os_vinculada  TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_peca          RECORD;
  v_disponivel    INTEGER;
  v_mov_id        UUID;
  v_retirada_id   UUID;
BEGIN
  SELECT id, nome, sku, qtd_atual, qtd_reservada, qtd_minima INTO v_peca
  FROM public.estoque_pecas
  WHERE id = p_peca_id AND empresa_id = p_empresa_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'Peça não encontrada');
  END IF;

  v_disponivel := v_peca.qtd_atual - v_peca.qtd_reservada;

  IF v_disponivel < p_quantidade THEN
    INSERT INTO public.totem_retiradas (
      empresa_id, sessao_id, operador_id, tipo_item,
      peca_id, nome_item, sku_item,
      quantidade, motivo, os_vinculada, status
    ) VALUES (
      p_empresa_id, p_sessao_id, p_operador_id, 'peca',
      p_peca_id, v_peca.nome, v_peca.sku,
      p_quantidade, p_motivo, p_os_vinculada, 'bloqueada'
    );

    INSERT INTO public.alertas (
      empresa_id, peca_id, tipo, descricao, prioridade
    ) VALUES (
      p_empresa_id, p_peca_id, 'falta_peca',
      'Totem bloqueado: estoque insuficiente de ' || v_peca.nome,
      'alta'
    );

    RETURN jsonb_build_object(
      'ok', false,
      'erro', 'Estoque de peça insuficiente',
      'disponivel', v_disponivel,
      'solicitado', p_quantidade
    );
  END IF;

  UPDATE public.estoque_pecas
  SET qtd_atual = qtd_atual - p_quantidade
  WHERE id = v_peca.id;

  INSERT INTO public.movimentacoes_estoque (
    empresa_id, entidade_tipo, entidade_id,
    tipo, quantidade, motivo,
    referencia_tipo, referencia_id, usuario_id
  ) VALUES (
    p_empresa_id, 'peca', p_peca_id,
    'saida', p_quantidade, p_motivo,
    'totem', p_sessao_id, p_operador_id
  ) RETURNING id INTO v_mov_id;

  INSERT INTO public.totem_retiradas (
    empresa_id, sessao_id, operador_id, tipo_item,
    peca_id, nome_item, sku_item,
    quantidade, motivo, os_vinculada, status, movimentacao_id
  ) VALUES (
    p_empresa_id, p_sessao_id, p_operador_id, 'peca',
    p_peca_id, v_peca.nome, v_peca.sku,
    p_quantidade, p_motivo, p_os_vinculada, 'confirmada', v_mov_id
  ) RETURNING id INTO v_retirada_id;

  INSERT INTO public.logs_acesso (usuario_id, empresa_id, acao, detalhes)
  VALUES (
    p_operador_id, p_empresa_id, 'TOTEM_RETIRADA_PECA',
    jsonb_build_object(
      'peca_id', p_peca_id,
      'peca_nome', v_peca.nome,
      'quantidade', p_quantidade,
      'motivo', p_motivo
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'retirada_id', v_retirada_id,
    'peca_nome', v_peca.nome,
    'sku', v_peca.sku,
    'quantidade', p_quantidade,
    'estoque_restante', v_peca.qtd_atual - p_quantidade,
    'criado_em', NOW()
  );
END;
$$;
