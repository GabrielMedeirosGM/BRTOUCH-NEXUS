import { supabase } from '@/integrations/supabase/client';
import type { Recomendacao } from './decisionEngine';

export const toNumber = (value: unknown, fallback = 0): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

// ── Score / Decision Engine ──
export function calcularScoreReal(preco: number, custo: number, custoReparo: number, tempoEstoqueDias: number) {
  const precoN = toNumber(preco);
  const custoN = toNumber(custo);
  const custoReparoN = toNumber(custoReparo);
  const tempo = toNumber(tempoEstoqueDias);

  const margem = precoN - (custoN + custoReparoN);
  const score = (margem * 0.6) - (tempo * 0.4);
  const scoreSeguro = toNumber(score);

  let recomendacao: Recomendacao;
  if (scoreSeguro >= 8) recomendacao = 'vender';
  else if (scoreSeguro >= 5) recomendacao = 'promover';
  else if (scoreSeguro >= 3) recomendacao = 'reparar';
  else if (scoreSeguro >= 1) recomendacao = 'ajustar_preco';
  else recomendacao = 'desmontar';

  return { score: parseFloat(scoreSeguro.toFixed(2)), recomendacao };
}

// ── Comissão DEV: idempotente (RN-03) ──
export async function registrarComissao(pedido: {
  empresa_id: string;
  id: string;
  total: number;
  status_pedido: string;
  status_pagamento: string;
  taxa_comissao?: number;
}): Promise<number | null> {
  if (pedido.status_pedido !== 'confirmado') return null;
  if (pedido.status_pagamento !== 'pago') return null;

  const { data: existe } = await supabase
    .from('comissoes_dev')
    .select('id')
    .eq('pedido_id', pedido.id)
    .maybeSingle();

  if (existe) return null;

  const total = toNumber(pedido.total);
  const taxa = toNumber(pedido.taxa_comissao, 5);
  const valor = parseFloat((total * (taxa / 100)).toFixed(2));

  await supabase.from('comissoes_dev').insert({
    empresa_id: pedido.empresa_id,
    pedido_id: pedido.id,
    valor_pedido: total,
    valor_comissao: valor,
    taxa_comissao: taxa,
    status: 'pendente',
  });

  return valor;
}

// ── Movimentação de Estoque (auditoria) ──
export async function criarMovimentacao(params: {
  empresa_id: string;
  entidade_tipo: 'produto' | 'peca';
  entidade_id: string;
  tipo: 'entrada' | 'saida' | 'reserva' | 'cancelamento_reserva' | 'ajuste';
  quantidade: number;
  motivo: string;
  referencia_tipo?: 'pedido' | 'os' | 'desmontagem' | 'ajuste' | 'totem' | 'entrada_lote';
  referencia_id?: string;
  usuario_id?: string;
}) {
  const { error } = await supabase.from('movimentacoes_estoque').insert({
    empresa_id: params.empresa_id,
    entidade_tipo: params.entidade_tipo,
    entidade_id: params.entidade_id,
    tipo: params.tipo,
    quantidade: toNumber(params.quantidade),
    motivo: params.motivo,
    referencia_tipo: params.referencia_tipo || null,
    referencia_id: params.referencia_id || null,
    usuario_id: params.usuario_id || null,
  });

  if (error) throw new Error(`Erro ao registrar movimentação: ${error.message}`);
}

// ── Fetch produtos com estoque (para loja e admin) ──
export async function fetchProdutosAtivos(empresaId?: string, includeInternals = false) {
  const campos = includeInternals
    ? `id, empresa_id, categoria_id, nome, descricao, sku, preco, custo, custo_reparo, score, recomendacao, estado,
       imagem_url, ativo, destaque, created_at, updated_at,
       estoque (qtd_atual, qtd_reservada, qtd_minima, tempo_estoque_dias),
       categorias (id, nome)`
    : `id, empresa_id, categoria_id, nome, descricao, sku, preco, estado,
       imagem_url, ativo, destaque, created_at, updated_at,
       estoque (qtd_atual, qtd_reservada, qtd_minima, tempo_estoque_dias),
       categorias (id, nome)`;

  let query = supabase
    .from('produtos')
    .select(campos)
    .eq('ativo', true);

  if (empresaId) {
    query = query.eq('empresa_id', empresaId);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map((p: any) => {
    const est = Array.isArray(p.estoque) ? p.estoque[0] : p.estoque;
    const custo = toNumber(p.custo);
    const custoReparo = toNumber(p.custo_reparo);
    const tempoEstoque = toNumber(est?.tempo_estoque_dias);
    const preco = toNumber(p.preco);

    const computed = includeInternals
      ? calcularScoreReal(preco, custo, custoReparo, tempoEstoque)
      : { score: null, recomendacao: null };

    return {
      ...p,
      preco,
      qtd_atual: toNumber(est?.qtd_atual),
      qtd_reservada: toNumber(est?.qtd_reservada),
      qtd_minima: toNumber(est?.qtd_minima, 1),
      tempo_estoque_dias: tempoEstoque,
      categoria_nome: (p.categorias as any)?.nome ?? 'Sem categoria',
      ...(includeInternals
        ? { score: computed.score, recomendacao: computed.recomendacao, custo, custo_reparo: custoReparo }
        : {}),
    };
  });
}

// ── Fetch pedidos ──
export async function fetchPedidos(empresaId: string, limit = 50) {
  const { data, error } = await supabase
    .from('pedidos')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data || []).map((p: any) => ({
    ...p,
    subtotal: toNumber(p.subtotal),
    desconto: toNumber(p.desconto),
    frete: toNumber(p.frete),
    total: toNumber(p.total),
    lucro_bruto: toNumber(p.lucro_bruto),
    lucro_liquido: toNumber(p.lucro_liquido),
    lucro_empresa: toNumber(p.lucro_empresa),
  }));
}

// ── Fetch alertas ──
export async function fetchAlertas(empresaId: string, apenasAtivos = true) {
  let query = supabase
    .from('alertas')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false });

  if (apenasAtivos) {
    query = query.eq('resolvido', false);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

// ── Resolver alerta ──
export async function resolverAlerta(alertaId: string, userId: string) {
  const { error } = await supabase
    .from('alertas')
    .update({
      resolvido: true,
      resolvido_por: userId,
      resolvido_em: new Date().toISOString(),
    })
    .eq('id', alertaId);

  if (error) throw error;
}

// ── Fetch peças (estoque_pecas) ──
export async function fetchPecas(empresaId: string) {
  const { data, error } = await supabase
    .from('estoque_pecas')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('nome');

  if (error) throw error;

  return (data || []).map((p: any) => ({
    ...p,
    qtd_atual: toNumber(p.qtd_atual),
    qtd_reservada: toNumber(p.qtd_reservada),
    qtd_minima: toNumber(p.qtd_minima, 1),
    custo_unitario: toNumber(p.custo_unitario),
  }));
}

// ── Fetch comissões DEV ──
export async function fetchComissoesDev(empresaId?: string) {
  let query = supabase
    .from('comissoes_dev')
    .select('*, empresas(nome)')
    .order('created_at', { ascending: false });

  if (empresaId) {
    query = query.eq('empresa_id', empresaId);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map((c: any) => ({
    ...c,
    valor_pedido: toNumber(c.valor_pedido),
    taxa_comissao: toNumber(c.taxa_comissao),
    valor_comissao: toNumber(c.valor_comissao),
  }));
}

// ── Format currency ──
export const fmtBRL = (v: unknown) =>
  toNumber(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
