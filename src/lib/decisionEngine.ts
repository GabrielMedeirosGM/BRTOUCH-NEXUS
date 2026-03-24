export interface ProdutoMock {
  id: string;
  nome: string;
  sku: string;
  categoria: string;
  preco: number;
  custo: number;
  custo_reparo: number;
  qtd_atual: number;
  qtd_reservada: number;
  tempo_estoque_dias: number;
  estado: string;
}

export interface PedidoMock {
  id: string;
  numero_pedido: string;
  cliente_nome: string;
  total: number;
  lucro_bruto: number;
  lucro_empresa: number;
  status_pedido: 'pendente' | 'confirmado' | 'cancelado' | 'enviado';
  status_pagamento: 'pendente' | 'pago' | 'falhou';
  data_criacao: string;
}

export type Recomendacao = 'vender' | 'promover' | 'reparar' | 'ajustar_preco' | 'desmontar';

export interface ScoreResult {
  score: number;
  recomendacao: Recomendacao;
}

/**
 * Motor de Decisão — RN-04
 * score = (margem * 0.6) - (tempo * 0.4)
 * margem = preco - (custo + custo_reparo)
 */
export function calcularScore(produto: Pick<ProdutoMock, 'preco' | 'custo' | 'custo_reparo' | 'tempo_estoque_dias'>): ScoreResult {
  const preco = Number.isFinite(Number(produto.preco)) ? Number(produto.preco) : 0;
  const custo = Number.isFinite(Number(produto.custo)) ? Number(produto.custo) : 0;
  const custoReparo = Number.isFinite(Number(produto.custo_reparo)) ? Number(produto.custo_reparo) : 0;
  const tempo = Number.isFinite(Number(produto.tempo_estoque_dias)) ? Number(produto.tempo_estoque_dias) : 0;

  const margem = preco - (custo + custoReparo);
  const scoreRaw = (margem * 0.6) - (tempo * 0.4);
  const score = Number.isFinite(scoreRaw) ? scoreRaw : 0;

  let recomendacao: Recomendacao;
  if (score >= 8) recomendacao = 'vender';
  else if (score >= 5) recomendacao = 'promover';
  else if (score >= 3) recomendacao = 'reparar';
  else if (score >= 1) recomendacao = 'ajustar_preco';
  else recomendacao = 'desmontar';

  return { score: parseFloat(score.toFixed(2)), recomendacao };
}

export function getRecomendacaoConfig(rec: Recomendacao) {
  const map: Record<Recomendacao, { label: string; color: string; bgColor: string; urgencia: string }> = {
    vender:        { label: 'VENDER',        color: 'text-success',     bgColor: 'bg-success/10',     urgencia: 'Normal' },
    promover:      { label: 'PROMOVER',      color: 'text-primary',     bgColor: 'bg-primary/10',     urgencia: 'Monitorar' },
    reparar:       { label: 'REPARAR',       color: 'text-warning',     bgColor: 'bg-warning/10',     urgencia: 'Ação Breve' },
    ajustar_preco: { label: 'AJUSTAR PREÇO', color: 'text-orange-600',  bgColor: 'bg-orange-500/10',  urgencia: 'Urgente' },
    desmontar:     { label: 'DESMONTAR',     color: 'text-destructive', bgColor: 'bg-destructive/10', urgencia: 'Imediato' },
  };
  return map[rec];
}
