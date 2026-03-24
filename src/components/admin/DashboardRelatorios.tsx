import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend, LineChart, Line,
} from 'recharts';
import { fmtBRL } from '@/lib/supabase-helpers';
import {
  TrendingUp, DollarSign, Package, Wrench, ShoppingCart, AlertTriangle,
  BarChart3, Boxes, Activity, Target, Users, Tablet, FileText, Shield,
  ArrowDownRight, ArrowUpRight, Clock, CreditCard, Truck, Download,
} from 'lucide-react';
import { KPISkeleton, ListSkeleton } from '@/components/LoadingSkeleton';
import EmptyState from '@/components/EmptyState';

const COLORS = [
  'hsl(178,100%,20.8%)', 'hsl(176,52%,65.5%)', 'hsl(32,95%,44%)',
  'hsl(142,72%,29%)', 'hsl(0,72%,51%)', 'hsl(199,89%,48%)',
  'hsl(280,60%,50%)', 'hsl(45,93%,47%)',
];

const tooltipStyle = { background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8 };

const recomendacaoLabel: Record<string, { label: string; color: string }> = {
  vender:        { label: 'Vender',        color: 'bg-success/15 text-success' },
  promover:      { label: 'Promover',      color: 'bg-info/15 text-info' },
  reparar:       { label: 'Reparar',       color: 'bg-warning/15 text-warning' },
  ajustar_preco: { label: 'Ajustar Preço', color: 'bg-primary/15 text-primary' },
  desmontar:     { label: 'Desmontar',     color: 'bg-destructive/15 text-destructive' },
};

export default function DashboardRelatorios() {
  const { profile } = useAuth();
  const empresaId = profile?.empresa_id;

  const [loading, setLoading] = useState(true);
  const [periodo, setPeriodo] = useState('30d');

  // Data
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [ordens, setOrdens] = useState<any[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<any[]>([]);
  const [produtos, setProdutos] = useState<any[]>([]);
  const [alertas, setAlertas] = useState<any[]>([]);
  const [desmontagens, setDesmontagens] = useState<any[]>([]);
  const [pecas, setPecas] = useState<any[]>([]);
  const [totemRetiradas, setTotemRetiradas] = useState<any[]>([]);
  const [totemSessoes, setTotemSessoes] = useState<any[]>([]);
  const [comissoes, setComissoes] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [pedidoItens, setPedidoItens] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    loadData();
  }, [empresaId, periodo]);

  async function loadData() {
    setLoading(true);
    const dataInicio = new Date();
    switch (periodo) {
      case '7d': dataInicio.setDate(dataInicio.getDate() - 7); break;
      case '30d': dataInicio.setDate(dataInicio.getDate() - 30); break;
      case '90d': dataInicio.setDate(dataInicio.getDate() - 90); break;
      default: dataInicio.setFullYear(2000);
    }
    const desde = dataInicio.toISOString();

    try {
      const [pedRes, osRes, movRes, prodRes, alertRes, desmRes, pecRes, totemRetRes, totemSesRes, comRes, logRes, piRes] = await Promise.all([
        supabase.from('pedidos').select('*').eq('empresa_id', empresaId!).gte('created_at', desde).order('created_at', { ascending: true }),
        supabase.from('ordens_servico').select('*, itens(sku_item, modelo, categoria)').eq('empresa_id', empresaId!).gte('created_at', desde),
        supabase.from('movimentacoes_estoque').select('*').eq('empresa_id', empresaId!).gte('created_at', desde),
        supabase.from('produtos').select('*, estoque(qtd_atual, qtd_reservada, qtd_minima, tempo_estoque_dias)').eq('empresa_id', empresaId!).eq('ativo', true),
        supabase.from('alertas').select('*').eq('empresa_id', empresaId!).gte('created_at', desde),
        supabase.from('desmontagens').select('*, itens(sku_item, modelo, categoria)').eq('empresa_id', empresaId!).gte('created_at', desde),
        supabase.from('estoque_pecas').select('*').eq('empresa_id', empresaId!),
        supabase.from('totem_retiradas').select('*').eq('empresa_id', empresaId!).gte('created_at', desde).order('created_at', { ascending: false }),
        supabase.from('totem_sessoes').select('*').eq('empresa_id', empresaId!).gte('aberta_em', desde),
        supabase.from('comissoes_dev').select('*').eq('empresa_id', empresaId!).gte('created_at', desde).order('created_at', { ascending: false }),
        supabase.from('logs_acesso').select('*').eq('empresa_id', empresaId!).gte('created_at', desde).order('created_at', { ascending: false }).limit(100),
        supabase.from('pedido_itens').select('*').in('pedido_id', []),
      ]);

      setPedidos(pedRes.data || []);
      setOrdens(osRes.data || []);
      setMovimentacoes(movRes.data || []);
      setProdutos(prodRes.data || []);
      setAlertas(alertRes.data || []);
      setDesmontagens(desmRes.data || []);
      setPecas(pecRes.data || []);
      setTotemRetiradas(totemRetRes.data || []);
      setTotemSessoes(totemSesRes.data || []);
      setComissoes(comRes.data || []);
      setLogs(logRes.data || []);

      // Fetch pedido_itens for top products
      const pedIds = (pedRes.data || []).map((p: any) => p.id);
      if (pedIds.length > 0) {
        const { data: piData } = await supabase.from('pedido_itens').select('*').in('pedido_id', pedIds);
        setPedidoItens(piData || []);
      } else {
        setPedidoItens([]);
      }
    } finally { setLoading(false); }
  }

  // ══════════ COMPUTED ══════════

  // Financeiro
  const finKpis = useMemo(() => {
    const validos = pedidos.filter(p => p.status_pedido !== 'cancelado');
    const pagos = pedidos.filter(p => p.status_pagamento === 'pago');
    const faturamento = validos.reduce((s, p) => s + Number(p.total), 0);
    const lucro = validos.reduce((s, p) => s + Number(p.lucro_empresa || 0), 0);
    const ticketMedio = validos.length > 0 ? faturamento / validos.length : 0;
    const totalComissao = comissoes.reduce((s, c) => s + Number(c.valor_comissao || 0), 0);
    const frete = validos.reduce((s, p) => s + Number(p.frete || 0), 0);
    const desconto = validos.reduce((s, p) => s + Number(p.desconto || 0), 0);

    return { faturamento, lucro, ticketMedio, totalPedidos: validos.length, totalComissao, frete, desconto, pagos: pagos.length };
  }, [pedidos, comissoes]);

  const vendasPorDia = useMemo(() => {
    const map: Record<string, { dia: string; vendas: number; lucro: number; pedidos: number }> = {};
    pedidos.filter(p => p.status_pedido !== 'cancelado').forEach(p => {
      const dia = new Date(p.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
      if (!map[dia]) map[dia] = { dia, vendas: 0, lucro: 0, pedidos: 0 };
      map[dia].vendas += Number(p.total);
      map[dia].lucro += Number(p.lucro_empresa || 0);
      map[dia].pedidos += 1;
    });
    return Object.values(map);
  }, [pedidos]);

  const pedidosPorStatus = useMemo(() => {
    const labels: Record<string, string> = { pendente: 'Pendente', confirmado: 'Confirmado', enviado: 'Enviado', entregue: 'Entregue', cancelado: 'Cancelado' };
    const map: Record<string, number> = {};
    pedidos.forEach(p => { map[p.status_pedido] = (map[p.status_pedido] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name: labels[name] || name, value }));
  }, [pedidos]);

  const pedidosPorPagamento = useMemo(() => {
    const labels: Record<string, string> = { pendente: 'Pendente', pago: 'Pago', falhou: 'Falhou', reembolsado: 'Reembolsado' };
    const map: Record<string, number> = {};
    pedidos.forEach(p => { map[p.status_pagamento] = (map[p.status_pagamento] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name: labels[name] || name, value }));
  }, [pedidos]);

  const topProdutosVendidos = useMemo(() => {
    const map: Record<string, { nome: string; qtd: number; receita: number }> = {};
    pedidoItens.forEach(pi => {
      if (!map[pi.produto_id]) map[pi.produto_id] = { nome: pi.nome_snapshot, qtd: 0, receita: 0 };
      map[pi.produto_id].qtd += pi.quantidade;
      map[pi.produto_id].receita += Number(pi.subtotal);
    });
    return Object.values(map).sort((a, b) => b.receita - a.receita).slice(0, 8);
  }, [pedidoItens]);

  // Estoque
  const estoqueKpis = useMemo(() => {
    const valorImobilizado = produtos.reduce((s, p) => {
      const est = Array.isArray(p.estoque) ? p.estoque[0] : p.estoque;
      return s + (Number(p.custo) * (est?.qtd_atual || 0));
    }, 0);
    const parados = produtos.filter(p => {
      const est = Array.isArray(p.estoque) ? p.estoque[0] : p.estoque;
      return (est?.tempo_estoque_dias || 0) > 30;
    }).length;
    const totalPecas = pecas.reduce((s, pc) => s + pc.qtd_atual, 0);
    const pecasCriticas = pecas.filter(pc => (pc.qtd_atual - pc.qtd_reservada) <= pc.qtd_minima).length;
    const totalProdutos = produtos.length;
    const alertasAtivos = alertas.filter(a => !a.resolvido).length;
    return { valorImobilizado, parados, totalPecas, pecasCriticas, totalProdutos, alertasAtivos };
  }, [produtos, pecas, alertas]);

  const movPorTipo = useMemo(() => {
    const labels: Record<string, string> = { entrada: 'Entrada', saida: 'Saída', reserva: 'Reserva', cancelamento_reserva: 'Canc. Reserva', ajuste: 'Ajuste' };
    const map: Record<string, number> = {};
    movimentacoes.forEach(m => { map[m.tipo] = (map[m.tipo] || 0) + m.quantidade; });
    return Object.entries(map).map(([name, value]) => ({ name: labels[name] || name, value }));
  }, [movimentacoes]);

  const movPorDia = useMemo(() => {
    const map: Record<string, { dia: string; entradas: number; saidas: number }> = {};
    movimentacoes.forEach(m => {
      const dia = new Date(m.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
      if (!map[dia]) map[dia] = { dia, entradas: 0, saidas: 0 };
      if (m.tipo === 'entrada') map[dia].entradas += m.quantidade;
      if (m.tipo === 'saida') map[dia].saidas += m.quantidade;
    });
    return Object.values(map);
  }, [movimentacoes]);

  const produtosPorRecomendacao = useMemo(() => {
    const map: Record<string, number> = {};
    produtos.forEach(p => { map[p.recomendacao || 'vender'] = (map[p.recomendacao || 'vender'] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name: recomendacaoLabel[name]?.label || name, value }));
  }, [produtos]);

  const produtosParadosList = useMemo(() => {
    return produtos.map(p => {
      const est = Array.isArray(p.estoque) ? p.estoque[0] : p.estoque;
      return { ...p, tempo: est?.tempo_estoque_dias || 0, qtd: est?.qtd_atual || 0 };
    }).filter(p => p.tempo > 30).sort((a, b) => b.tempo - a.tempo).slice(0, 10);
  }, [produtos]);

  const estoqueBaixoList = useMemo(() => {
    return produtos.map(p => {
      const est = Array.isArray(p.estoque) ? p.estoque[0] : p.estoque;
      return { ...p, disponivel: (est?.qtd_atual || 0) - (est?.qtd_reservada || 0), minima: est?.qtd_minima || 1 };
    }).filter(p => p.disponivel <= p.minima).sort((a, b) => a.disponivel - b.disponivel).slice(0, 10);
  }, [produtos]);

  const pecasBaixasList = useMemo(() => {
    return pecas.filter(pc => (pc.qtd_atual - pc.qtd_reservada) <= pc.qtd_minima)
      .sort((a, b) => (a.qtd_atual - a.qtd_reservada) - (b.qtd_atual - b.qtd_reservada)).slice(0, 10);
  }, [pecas]);

  // OS
  const osKpis = useMemo(() => {
    const total = ordens.length;
    const conc = ordens.filter(o => o.status === 'concluida').length;
    const taxa = total > 0 ? Math.round((conc / total) * 100) : 0;
    const reparados = ordens.filter(o => o.resultado === 'reparado').length;
    const semViabilidade = ordens.filter(o => o.resultado === 'nao_reparado').length;
    const custoTotal = ordens.reduce((s, o) => s + Number(o.custo_total || 0), 0);
    const emAberto = ordens.filter(o => !['concluida', 'cancelada'].includes(o.status)).length;
    const aguardPeca = ordens.filter(o => o.status === 'aguardando_peca').length;
    // Tempo médio de resolução
    const concluidas = ordens.filter(o => o.status === 'concluida' && o.data_conclusao);
    let tempoMedioDias = 0;
    if (concluidas.length > 0) {
      const totalDias = concluidas.reduce((s, o) => {
        const inicio = new Date(o.created_at).getTime();
        const fim = new Date(o.data_conclusao).getTime();
        return s + (fim - inicio) / (1000 * 60 * 60 * 24);
      }, 0);
      tempoMedioDias = Math.round(totalDias / concluidas.length);
    }
    return { total, conc, taxa, reparados, semViabilidade, custoTotal, emAberto, aguardPeca, tempoMedioDias };
  }, [ordens]);

  const osPorStatus = useMemo(() => {
    const labels: Record<string, string> = { aberta: 'Aberta', em_diagnostico: 'Diagnóstico', em_reparo: 'Reparo', aguardando_peca: 'Aguard. Peça', concluida: 'Concluída', cancelada: 'Cancelada' };
    const map: Record<string, number> = {};
    ordens.forEach(o => { map[o.status] = (map[o.status] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name: labels[name] || name, value }));
  }, [ordens]);

  const osPorResultado = useMemo(() => {
    const labels: Record<string, string> = { reparado: 'Reparado', nao_reparado: 'Sem Viabilidade', parcial: 'Parcial' };
    const map: Record<string, number> = {};
    ordens.filter(o => o.resultado).forEach(o => { map[o.resultado] = (map[o.resultado] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name: labels[name] || name, value }));
  }, [ordens]);

  const osPorCategoria = useMemo(() => {
    const map: Record<string, number> = {};
    ordens.forEach(o => {
      const cat = o.itens?.categoria || 'outro';
      map[cat] = (map[cat] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name: name.toUpperCase(), value }));
  }, [ordens]);

  // Desmontagens
  const desmKpis = useMemo(() => {
    const total = desmontagens.length;
    const concluidas = desmontagens.filter(d => d.status === 'concluida').length;
    const valorRecuperado = desmontagens.reduce((s, d) => s + Number(d.valor_recuperado || 0), 0);
    return { total, concluidas, valorRecuperado };
  }, [desmontagens]);

  // Totem
  const totemKpis = useMemo(() => {
    const total = totemRetiradas.length;
    const confirmadas = totemRetiradas.filter(r => r.status === 'confirmada').length;
    const bloqueadas = totemRetiradas.filter(r => r.status === 'bloqueada').length;
    const sessoes = totemSessoes.length;
    const itensRetirados = totemRetiradas.filter(r => r.status === 'confirmada').reduce((s, r) => s + r.quantidade, 0);
    return { total, confirmadas, bloqueadas, sessoes, itensRetirados };
  }, [totemRetiradas, totemSessoes]);

  const totemPorMotivo = useMemo(() => {
    const map: Record<string, number> = {};
    totemRetiradas.filter(r => r.status === 'confirmada').forEach(r => {
      map[r.motivo] = (map[r.motivo] || 0) + r.quantidade;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [totemRetiradas]);

  const totemPorDia = useMemo(() => {
    const map: Record<string, { dia: string; confirmadas: number; bloqueadas: number }> = {};
    totemRetiradas.forEach(r => {
      const dia = new Date(r.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
      if (!map[dia]) map[dia] = { dia, confirmadas: 0, bloqueadas: 0 };
      if (r.status === 'confirmada') map[dia].confirmadas += r.quantidade;
      else map[dia].bloqueadas += r.quantidade;
    });
    return Object.values(map);
  }, [totemRetiradas]);

  const totemTopItens = useMemo(() => {
    const map: Record<string, { nome: string; qtd: number }> = {};
    totemRetiradas.filter(r => r.status === 'confirmada').forEach(r => {
      const key = r.nome_item;
      if (!map[key]) map[key] = { nome: key, qtd: 0 };
      map[key].qtd += r.quantidade;
    });
    return Object.values(map).sort((a, b) => b.qtd - a.qtd).slice(0, 8);
  }, [totemRetiradas]);

  // Comissões
  const comissaoKpis = useMemo(() => {
    const total = comissoes.reduce((s, c) => s + Number(c.valor_comissao || 0), 0);
    const pendente = comissoes.filter(c => c.status === 'pendente').reduce((s, c) => s + Number(c.valor_comissao || 0), 0);
    const quantidade = comissoes.length;
    return { total, pendente, quantidade };
  }, [comissoes]);

  // Alertas
  const alertasPorTipo = useMemo(() => {
    const labels: Record<string, string> = { produto_parado: 'Produto Parado', estoque_baixo: 'Estoque Baixo', falta_peca: 'Falta Peça', score_critico: 'Score Crítico' };
    const map: Record<string, number> = {};
    alertas.forEach(a => { map[a.tipo] = (map[a.tipo] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name: labels[name] || name, value }));
  }, [alertas]);

  const alertasPorPrioridade = useMemo(() => {
    const labels: Record<string, string> = { baixa: 'Baixa', media: 'Média', alta: 'Alta', critica: 'Crítica' };
    const map: Record<string, number> = {};
    alertas.forEach(a => { map[a.prioridade] = (map[a.prioridade] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name: labels[name] || name, value }));
  }, [alertas]);

  // Logs / Auditoria
  const logsPorAcao = useMemo(() => {
    const map: Record<string, number> = {};
    logs.forEach(l => { map[l.acao] = (map[l.acao] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);
  }, [logs]);

  if (loading) {
    return <div className="space-y-6"><KPISkeleton count={6} /><ListSkeleton rows={3} /></div>;
  }

  return (
    <div className="space-y-6">
      {/* HEADER + FILTRO */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-foreground">Central de Relatórios</h2>
          <p className="text-sm text-muted-foreground">Todos os dados do sistema para tomada de decisão</p>
        </div>
        <Select value={periodo} onValueChange={setPeriodo}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">7 dias</SelectItem>
            <SelectItem value="30d">30 dias</SelectItem>
            <SelectItem value="90d">90 dias</SelectItem>
            <SelectItem value="todos">Tudo</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* SUB-TABS */}
      <Tabs defaultValue="financeiro" className="space-y-6">
        <TabsList className="bg-muted/50 p-1 flex-wrap h-auto gap-1">
          <TabsTrigger value="financeiro" className="gap-1.5 text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            <DollarSign className="h-3.5 w-3.5" /> Financeiro
          </TabsTrigger>
          <TabsTrigger value="estoque" className="gap-1.5 text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            <Package className="h-3.5 w-3.5" /> Estoque
          </TabsTrigger>
          <TabsTrigger value="assistencia" className="gap-1.5 text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            <Wrench className="h-3.5 w-3.5" /> Assistência
          </TabsTrigger>
          <TabsTrigger value="totem" className="gap-1.5 text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            <Tablet className="h-3.5 w-3.5" /> Totem
          </TabsTrigger>
          <TabsTrigger value="comissoes" className="gap-1.5 text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            <CreditCard className="h-3.5 w-3.5" /> Comissões
          </TabsTrigger>
          <TabsTrigger value="alertas" className="gap-1.5 text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            <AlertTriangle className="h-3.5 w-3.5" /> Alertas
          </TabsTrigger>
          <TabsTrigger value="auditoria" className="gap-1.5 text-xs data-[state=active]:bg-card data-[state=active]:shadow-sm">
            <Shield className="h-3.5 w-3.5" /> Auditoria
          </TabsTrigger>
        </TabsList>

        {/* ═══════ FINANCEIRO ═══════ */}
        <TabsContent value="financeiro" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KPICard label="Faturamento" value={fmtBRL(finKpis.faturamento)} icon={DollarSign} accent="border-l-success" />
            <KPICard label="Lucro Empresa" value={fmtBRL(finKpis.lucro)} icon={TrendingUp} accent="border-l-primary" />
            <KPICard label="Ticket Médio" value={fmtBRL(finKpis.ticketMedio)} icon={ShoppingCart} accent="border-l-info" />
            <KPICard label="Pedidos" value={String(finKpis.totalPedidos)} icon={ShoppingCart} accent="border-l-warning" sub={`${finKpis.pagos} pagos`} />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KPICard label="Comissão Dev (5%)" value={fmtBRL(finKpis.totalComissao)} icon={CreditCard} accent="border-l-warning" />
            <KPICard label="Frete Arrecadado" value={fmtBRL(finKpis.frete)} icon={Truck} accent="border-l-info" />
            <KPICard label="Descontos Dados" value={fmtBRL(finKpis.desconto)} icon={ArrowDownRight} accent="border-l-destructive" />
            <KPICard label="Margem Líquida" value={finKpis.faturamento > 0 ? `${Math.round((finKpis.lucro / finKpis.faturamento) * 100)}%` : '0%'} icon={ArrowUpRight} accent="border-l-success" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Faturamento vs Lucro</CardTitle></CardHeader>
              <CardContent>
                {vendasPorDia.length === 0 ? <EmptyState title="Sem vendas no período" icon={BarChart3} /> : (
                  <ResponsiveContainer width="100%" height={240}>
                    <AreaChart data={vendasPorDia}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="dia" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip formatter={(v: number) => fmtBRL(v)} contentStyle={tooltipStyle} />
                      <Legend />
                      <Area type="monotone" dataKey="vendas" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.15} name="Vendas" />
                      <Area type="monotone" dataKey="lucro" stroke={COLORS[3]} fill={COLORS[3]} fillOpacity={0.1} name="Lucro" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Pedidos por Status</CardTitle></CardHeader>
              <CardContent>
                {pedidosPorStatus.length === 0 ? <EmptyState title="Sem pedidos" icon={ShoppingCart} /> : (
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie data={pedidosPorStatus} cx="50%" cy="50%" outerRadius={80} innerRadius={40} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                        {pedidosPorStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Status de Pagamento</CardTitle></CardHeader>
              <CardContent>
                {pedidosPorPagamento.length === 0 ? <EmptyState title="Sem dados" icon={CreditCard} /> : (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={pedidosPorPagamento}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" fill={COLORS[1]} radius={[4, 4, 0, 0]} name="Qtd" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Top Produtos Vendidos</CardTitle></CardHeader>
              <CardContent>
                {topProdutosVendidos.length === 0 ? <EmptyState title="Sem vendas" icon={Target} /> : (
                  <div className="space-y-2 max-h-[200px] overflow-y-auto">
                    {topProdutosVendidos.map((p, i) => (
                      <div key={i} className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-muted/50">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[10px] font-bold text-primary bg-primary/10 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0">{i + 1}</span>
                          <span className="text-sm text-foreground truncate">{p.nome}</span>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="text-[10px] text-muted-foreground">{p.qtd} un</span>
                          <span className="text-xs font-bold text-foreground">{fmtBRL(p.receita)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ═══════ ESTOQUE ═══════ */}
        <TabsContent value="estoque" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <KPICard label="Valor Imobilizado" value={fmtBRL(estoqueKpis.valorImobilizado)} icon={Package} accent="border-l-warning" />
            <KPICard label="Produtos Ativos" value={String(estoqueKpis.totalProdutos)} icon={Target} accent="border-l-primary" />
            <KPICard label="Parados >30d" value={String(estoqueKpis.parados)} icon={Clock} accent="border-l-destructive" />
            <KPICard label="Total Peças" value={String(estoqueKpis.totalPecas)} icon={Boxes} accent="border-l-info" />
            <KPICard label="Peças Críticas" value={String(estoqueKpis.pecasCriticas)} icon={AlertTriangle} accent="border-l-destructive" />
            <KPICard label="Valor Recuperado" value={fmtBRL(desmKpis.valorRecuperado)} icon={ArrowUpRight} accent="border-l-success" sub={`${desmKpis.total} desmont.`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Movimentações por Tipo</CardTitle></CardHeader>
              <CardContent>
                {movPorTipo.length === 0 ? <EmptyState title="Sem movimentações" icon={Activity} /> : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={movPorTipo}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" fill={COLORS[2]} radius={[4, 4, 0, 0]} name="Quantidade" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Entradas vs Saídas por Dia</CardTitle></CardHeader>
              <CardContent>
                {movPorDia.length === 0 ? <EmptyState title="Sem dados" icon={Activity} /> : (
                  <ResponsiveContainer width="100%" height={240}>
                    <LineChart data={movPorDia}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="dia" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />
                      <Line type="monotone" dataKey="entradas" stroke={COLORS[3]} name="Entradas" strokeWidth={2} />
                      <Line type="monotone" dataKey="saidas" stroke={COLORS[4]} name="Saídas" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Produtos por Recomendação</CardTitle></CardHeader>
              <CardContent>
                {produtosPorRecomendacao.length === 0 ? <EmptyState title="Sem dados" icon={Target} /> : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={produtosPorRecomendacao} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={90} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" fill={COLORS[0]} radius={[0, 4, 4, 0]} name="Qtd" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-display flex items-center justify-between">
                  Produtos Parados {'>'}30 dias
                  {produtosParadosList.length > 0 && <Badge variant="destructive" className="text-[10px]">{produtosParadosList.length}</Badge>}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {produtosParadosList.length === 0 ? <EmptyState title="Nenhum parado" description="Bom giro!" icon={Package} /> : (
                  <div className="space-y-2 max-h-[240px] overflow-y-auto">
                    {produtosParadosList.map(p => (
                      <div key={p.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground truncate">{p.nome}</p>
                          <p className="text-[10px] text-muted-foreground">{p.sku} · {p.tempo}d · {p.qtd}un</p>
                        </div>
                        {p.recomendacao && (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${recomendacaoLabel[p.recomendacao]?.color || 'bg-muted text-muted-foreground'}`}>
                            {recomendacaoLabel[p.recomendacao]?.label}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Estoque Crítico */}
          {(estoqueBaixoList.length > 0 || pecasBaixasList.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {estoqueBaixoList.length > 0 && (
                <Card className="border-destructive/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-display flex items-center gap-2 text-destructive">
                      <AlertTriangle className="h-4 w-4" /> Produtos — Estoque Baixo
                      <Badge variant="destructive" className="text-[10px] ml-auto">{estoqueBaixoList.length}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-[200px] overflow-y-auto">
                      {estoqueBaixoList.map(p => (
                        <div key={p.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-destructive/5 border border-destructive/10">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground truncate">{p.nome}</p>
                            <p className="text-[10px] text-muted-foreground">{p.sku}</p>
                          </div>
                          <div className="text-right flex-shrink-0 ml-2">
                            <p className={`text-sm font-bold ${p.disponivel <= 0 ? 'text-destructive' : 'text-warning'}`}>
                              {p.disponivel <= 0 ? 'SEM ESTOQUE' : `${p.disponivel} un`}
                            </p>
                            <p className="text-[10px] text-muted-foreground">mín: {p.minima}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              {pecasBaixasList.length > 0 && (
                <Card className="border-warning/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-display flex items-center gap-2 text-warning">
                      <Boxes className="h-4 w-4" /> Peças — Estoque Crítico
                      <Badge className="text-[10px] ml-auto bg-warning/15 text-warning">{pecasBaixasList.length}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-[200px] overflow-y-auto">
                      {pecasBaixasList.map(pc => (
                        <div key={pc.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-warning/5 border border-warning/10">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground truncate">{pc.nome}</p>
                            <p className="text-[10px] text-muted-foreground">{pc.sku}</p>
                          </div>
                          <div className="text-right flex-shrink-0 ml-2">
                            <p className={`text-sm font-bold ${(pc.qtd_atual - pc.qtd_reservada) <= 0 ? 'text-destructive' : 'text-warning'}`}>
                              {pc.qtd_atual - pc.qtd_reservada} disp.
                            </p>
                            <p className="text-[10px] text-muted-foreground">mín: {pc.qtd_minima}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* ═══════ ASSISTÊNCIA TÉCNICA ═══════ */}
        <TabsContent value="assistencia" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KPICard label="Total OS" value={String(osKpis.total)} icon={Wrench} accent="border-l-warning" />
            <KPICard label="Em Aberto" value={String(osKpis.emAberto)} icon={Clock} accent="border-l-info" sub={`${osKpis.aguardPeca} aguard. peça`} />
            <KPICard label="Concluídas" value={String(osKpis.conc)} icon={Wrench} accent="border-l-success" sub={`${osKpis.taxa}% taxa`} />
            <KPICard label="Tempo Médio" value={`${osKpis.tempoMedioDias}d`} icon={Clock} accent="border-l-primary" sub="resolução" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KPICard label="Reparados" value={String(osKpis.reparados)} icon={Wrench} accent="border-l-success" />
            <KPICard label="Sem Viabilidade" value={String(osKpis.semViabilidade)} icon={AlertTriangle} accent="border-l-destructive" />
            <KPICard label="Custo Total OS" value={fmtBRL(osKpis.custoTotal)} icon={DollarSign} accent="border-l-warning" />
            <KPICard label="Desmontagens" value={String(desmKpis.total)} icon={Boxes} accent="border-l-info" sub={`${desmKpis.concluidas} concl.`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">OS por Status</CardTitle></CardHeader>
              <CardContent>
                {osPorStatus.length === 0 ? <EmptyState title="Sem OS" icon={Wrench} /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={osPorStatus} cx="50%" cy="50%" outerRadius={75} innerRadius={35} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                        {osPorStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Resultado das OS</CardTitle></CardHeader>
              <CardContent>
                {osPorResultado.length === 0 ? <EmptyState title="Sem conclusões" icon={Wrench} /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={osPorResultado} cx="50%" cy="50%" outerRadius={75} innerRadius={35} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                        {osPorResultado.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">OS por Categoria</CardTitle></CardHeader>
              <CardContent>
                {osPorCategoria.length === 0 ? <EmptyState title="Sem dados" icon={Wrench} /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={osPorCategoria}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" fill={COLORS[5]} radius={[4, 4, 0, 0]} name="Qtd" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ═══════ TOTEM ═══════ */}
        <TabsContent value="totem" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <KPICard label="Total Retiradas" value={String(totemKpis.total)} icon={Tablet} accent="border-l-primary" />
            <KPICard label="Confirmadas" value={String(totemKpis.confirmadas)} icon={Tablet} accent="border-l-success" />
            <KPICard label="Bloqueadas" value={String(totemKpis.bloqueadas)} icon={AlertTriangle} accent="border-l-destructive" />
            <KPICard label="Itens Retirados" value={String(totemKpis.itensRetirados)} icon={Package} accent="border-l-info" />
            <KPICard label="Sessões" value={String(totemKpis.sessoes)} icon={Users} accent="border-l-warning" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Retiradas por Dia</CardTitle></CardHeader>
              <CardContent>
                {totemPorDia.length === 0 ? <EmptyState title="Sem retiradas" icon={Tablet} /> : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={totemPorDia}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="dia" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />
                      <Bar dataKey="confirmadas" fill={COLORS[3]} radius={[4, 4, 0, 0]} name="Confirmadas" />
                      <Bar dataKey="bloqueadas" fill={COLORS[4]} radius={[4, 4, 0, 0]} name="Bloqueadas" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Retiradas por Motivo</CardTitle></CardHeader>
              <CardContent>
                {totemPorMotivo.length === 0 ? <EmptyState title="Sem dados" icon={FileText} /> : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={totemPorMotivo} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={120} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" fill={COLORS[0]} radius={[0, 4, 4, 0]} name="Qtd" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Top Itens Retirados</CardTitle></CardHeader>
            <CardContent>
              {totemTopItens.length === 0 ? <EmptyState title="Sem retiradas" icon={Package} /> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {totemTopItens.map((item, i) => (
                    <div key={i} className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-bold text-primary bg-primary/10 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0">{i + 1}</span>
                        <span className="text-sm text-foreground truncate">{item.nome}</span>
                      </div>
                      <span className="text-xs font-bold text-foreground flex-shrink-0">{item.qtd} un</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══════ COMISSÕES ═══════ */}
        <TabsContent value="comissoes" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <KPICard label="Total Comissão" value={fmtBRL(comissaoKpis.total)} icon={CreditCard} accent="border-l-warning" />
            <KPICard label="Pendente" value={fmtBRL(comissaoKpis.pendente)} icon={Clock} accent="border-l-destructive" />
            <KPICard label="Registros" value={String(comissaoKpis.quantidade)} icon={FileText} accent="border-l-primary" />
          </div>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Últimas Comissões Registradas</CardTitle></CardHeader>
            <CardContent>
              {comissoes.length === 0 ? <EmptyState title="Nenhuma comissão" description="Comissões são geradas quando pedidos são confirmados e pagos." icon={CreditCard} /> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[500px]">
                    <thead>
                      <tr className="border-b border-border bg-muted/50">
                        {['Data', 'Valor Pedido', 'Taxa', 'Comissão', 'Status'].map(h => (
                          <th key={h} className="px-4 py-2 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {comissoes.slice(0, 15).map(c => (
                        <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-2 text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString('pt-BR')}</td>
                          <td className="px-4 py-2 text-sm font-medium text-foreground">{fmtBRL(Number(c.valor_pedido))}</td>
                          <td className="px-4 py-2 text-xs text-muted-foreground">{c.taxa_comissao}%</td>
                          <td className="px-4 py-2 text-sm font-bold text-warning">{fmtBRL(Number(c.valor_comissao))}</td>
                          <td className="px-4 py-2">
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${c.status === 'pendente' ? 'bg-warning/15 text-warning' : 'bg-success/15 text-success'}`}>
                              {c.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══════ ALERTAS ═══════ */}
        <TabsContent value="alertas" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KPICard label="Total Alertas" value={String(alertas.length)} icon={AlertTriangle} accent="border-l-warning" />
            <KPICard label="Não Resolvidos" value={String(alertas.filter(a => !a.resolvido).length)} icon={AlertTriangle} accent="border-l-destructive" />
            <KPICard label="Resolvidos" value={String(alertas.filter(a => a.resolvido).length)} icon={AlertTriangle} accent="border-l-success" />
            <KPICard label="Críticos" value={String(alertas.filter(a => a.prioridade === 'critica').length)} icon={AlertTriangle} accent="border-l-destructive" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Alertas por Tipo</CardTitle></CardHeader>
              <CardContent>
                {alertasPorTipo.length === 0 ? <EmptyState title="Sem alertas" icon={AlertTriangle} /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={alertasPorTipo} cx="50%" cy="50%" outerRadius={75} innerRadius={35} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                        {alertasPorTipo.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Alertas por Prioridade</CardTitle></CardHeader>
              <CardContent>
                {alertasPorPrioridade.length === 0 ? <EmptyState title="Sem alertas" icon={AlertTriangle} /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={alertasPorPrioridade}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" fill={COLORS[4]} radius={[4, 4, 0, 0]} name="Qtd" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ═══════ AUDITORIA ═══════ */}
        <TabsContent value="auditoria" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <KPICard label="Total Logs" value={String(logs.length)} icon={Shield} accent="border-l-primary" />
            <KPICard label="Movimentações" value={String(movimentacoes.length)} icon={Activity} accent="border-l-info" />
            <KPICard label="Ações Distintas" value={String(logsPorAcao.length)} icon={FileText} accent="border-l-warning" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Ações Mais Frequentes</CardTitle></CardHeader>
              <CardContent>
                {logsPorAcao.length === 0 ? <EmptyState title="Sem logs" icon={Shield} /> : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={logsPorAcao} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={140} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" fill={COLORS[6]} radius={[0, 4, 4, 0]} name="Qtd" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-display">Últimas Ações</CardTitle></CardHeader>
              <CardContent>
                {logs.length === 0 ? <EmptyState title="Sem registros" icon={FileText} /> : (
                  <div className="space-y-2 max-h-[240px] overflow-y-auto">
                    {logs.slice(0, 15).map(l => (
                      <div key={l.id} className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-muted/50 gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-foreground">{l.acao}</p>
                          <p className="text-[10px] text-muted-foreground">{new Date(l.created_at).toLocaleString('pt-BR')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── KPI Card ──
function KPICard({ label, value, icon: Icon, accent, sub }: { label: string; value: string; icon: React.ElementType; accent: string; sub?: string }) {
  return (
    <Card className={`border-l-4 ${accent}`}>
      <CardContent className="pt-4 pb-3 px-4">
        <div className="flex items-center gap-2 mb-1">
          <Icon className="h-4 w-4 text-muted-foreground" />
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
        </div>
        <p className="text-lg md:text-xl font-display font-bold text-foreground">{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
      </CardContent>
    </Card>
  );
}
