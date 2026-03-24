import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  DollarSign, TrendingUp, ShoppingCart, CreditCard, Search, Eye, X,
  Loader2, CheckCircle, Truck, RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { fmtBRL, registrarComissao, criarMovimentacao } from '@/lib/supabase-helpers';
import EmptyState from '@/components/EmptyState';
import { KPISkeleton, ListSkeleton } from '@/components/LoadingSkeleton';
import ConfirmDialog from '@/components/ConfirmDialog';

const TAXA_COMISSAO = 0.05;

const statusPedidoColors: Record<string, string> = {
  pendente: 'bg-muted text-muted-foreground',
  confirmado: 'bg-success/10 text-success',
  enviado: 'bg-primary/10 text-primary',
  entregue: 'bg-primary-light/20 text-primary-dark',
  cancelado: 'bg-destructive/10 text-destructive',
};

const statusPagamentoColors: Record<string, string> = {
  pendente: 'bg-warning/10 text-warning',
  pago: 'bg-success/10 text-success',
  falhou: 'bg-destructive/10 text-destructive',
  reembolsado: 'bg-info/10 text-info',
};

export default function AdminPedidos() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const empresaId = profile?.empresa_id;

  const [loading, setLoading] = useState(true);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedPedido, setSelectedPedido] = useState<any | null>(null);
  const [pedidoItens, setPedidoItens] = useState<any[]>([]);
  const [loadingItens, setLoadingItens] = useState(false);

  // Action states
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [confirmingShip, setConfirmingShip] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const loadPedidos = useCallback(async () => {
    if (!empresaId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('pedidos')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      setPedidos(data || []);
    } catch (e: any) {
      toast({ title: 'Erro ao carregar pedidos', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [empresaId]);

  useEffect(() => { loadPedidos(); }, [loadPedidos]);

  // Load items when selecting a pedido
  useEffect(() => {
    if (!selectedPedido) { setPedidoItens([]); return; }
    (async () => {
      setLoadingItens(true);
      const { data } = await supabase
        .from('pedido_itens')
        .select('*')
        .eq('pedido_id', selectedPedido.id);
      setPedidoItens(data || []);
      setLoadingItens(false);
    })();
  }, [selectedPedido?.id]);

  const filtered = useMemo(() => {
    return pedidos.filter((p) => {
      const matchSearch = p.numero_pedido.toLowerCase().includes(search.toLowerCase()) ||
        p.cliente_nome.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === 'all' || p.status_pedido === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [pedidos, search, statusFilter]);

  // KPIs
  const kpis = useMemo(() => {
    const confirmados = pedidos.filter((p) => p.status_pedido === 'confirmado' && p.status_pagamento === 'pago');
    const faturamento = pedidos.filter(p => p.status_pedido !== 'cancelado').reduce((s, p) => s + Number(p.total), 0);
    const lucroTotal = confirmados.reduce((s, p) => s + Number(p.lucro_empresa || 0), 0);
    const comissaoTotal = confirmados.reduce((s, p) => s + Number(p.total) * TAXA_COMISSAO, 0);
    return [
      { label: 'Faturamento', value: fmtBRL(faturamento), icon: DollarSign, color: 'border-l-primary' },
      { label: 'Lucro Empresa', value: fmtBRL(lucroTotal), icon: TrendingUp, color: 'border-l-success' },
      { label: 'Comissão Dev', value: fmtBRL(comissaoTotal), icon: CreditCard, color: 'border-l-warning' },
      { label: 'Total Pedidos', value: String(pedidos.length), icon: ShoppingCart, color: 'border-l-primary-dark' },
    ];
  }, [pedidos]);

  // ── Confirmar Pagamento ──
  async function handleConfirmarPagamento() {
    if (!selectedPedido || !empresaId) return;
    setActionLoading(true);
    try {
      // Update pedido
      const { error } = await supabase
        .from('pedidos')
        .update({
          status_pedido: 'confirmado',
          status_pagamento: 'pago',
        })
        .eq('id', selectedPedido.id);
      if (error) throw error;

      // Stock deduction for each item
      for (const item of pedidoItens) {
        // Update estoque
        const { data: est } = await supabase
          .from('estoque')
          .select('id, qtd_atual, qtd_reservada')
          .eq('produto_id', item.produto_id)
          .eq('empresa_id', empresaId)
          .single();

        if (est) {
          await supabase.from('estoque').update({
            qtd_atual: est.qtd_atual - item.quantidade,
            qtd_reservada: Math.max(0, est.qtd_reservada - item.quantidade),
          }).eq('id', est.id);

          await criarMovimentacao({
            empresa_id: empresaId,
            entidade_tipo: 'produto',
            entidade_id: item.produto_id,
            tipo: 'saida',
            quantidade: item.quantidade,
            motivo: `Venda confirmada - Pedido ${selectedPedido.numero_pedido}`,
            referencia_tipo: 'pedido',
            referencia_id: selectedPedido.id,
          });
        }
      }

      // Register commission
      await registrarComissao({
        empresa_id: empresaId,
        id: selectedPedido.id,
        total: Number(selectedPedido.total),
        status_pedido: 'confirmado',
        status_pagamento: 'pago',
      });

      toast({ title: 'Pagamento confirmado', description: 'Estoque baixado e comissão registrada.' });
      setConfirmingPayment(false);
      setSelectedPedido(null);
      loadPedidos();
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    } finally {
      setActionLoading(false);
    }
  }

  // ── Registrar Envio ──
  async function handleRegistrarEnvio() {
    if (!selectedPedido) return;
    setActionLoading(true);
    try {
      const { error } = await supabase
        .from('pedidos')
        .update({ status_pedido: 'enviado' })
        .eq('id', selectedPedido.id);
      if (error) throw error;

      toast({ title: 'Envio registrado' });
      setConfirmingShip(false);
      setSelectedPedido(null);
      loadPedidos();
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <KPISkeleton count={4} />
        <ListSkeleton rows={6} />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto overflow-x-hidden pb-24 md:pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Pedidos & Financeiro</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Gestão de pedidos, pagamentos e métricas financeiras</p>
        </div>
        <Button variant="outline" size="sm" onClick={loadPedidos} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Atualizar
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi, i) => (
          <motion.div key={kpi.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
            className={`bg-card rounded-xl p-4 border-l-4 ${kpi.color} shadow-sm`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{kpi.label}</span>
              <kpi.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <span className="text-xl font-display font-bold text-foreground">{kpi.value}</span>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar pedido ou cliente..." className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pendente">Pendente</SelectItem>
            <SelectItem value="confirmado">Confirmado</SelectItem>
            <SelectItem value="enviado">Enviado</SelectItem>
            <SelectItem value="entregue">Entregue</SelectItem>
            <SelectItem value="cancelado">Cancelado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table + Drawer */}
      <div className="flex gap-6 items-start">
        <div className="flex-1 min-w-0 transition-all duration-500">
          {filtered.length === 0 ? (
            <EmptyState title="Nenhum pedido encontrado" description="Ajuste os filtros ou aguarde novos pedidos." icon={ShoppingCart} />
          ) : (
            <>
              {/* Mobile cards */}
              <div className="space-y-3 md:hidden">
                {filtered.map((ped) => (
                  <div key={ped.id} className="bg-card rounded-xl p-4 border border-border shadow-sm space-y-2"
                    onClick={() => setSelectedPedido(selectedPedido?.id === ped.id ? null : ped)}>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-medium text-foreground">{ped.numero_pedido}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${statusPedidoColors[ped.status_pedido] || 'bg-muted text-muted-foreground'}`}>
                        {ped.status_pedido}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground">{ped.cliente_nome}</p>
                    <div className="flex items-center justify-between text-xs">
                      <span className={`px-2 py-0.5 rounded-full font-semibold capitalize ${statusPagamentoColors[ped.status_pagamento] || 'bg-muted text-muted-foreground'}`}>
                        {ped.status_pagamento}
                      </span>
                      <span className="font-bold text-foreground">{fmtBRL(Number(ped.total))}</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>{new Date(ped.created_at).toLocaleDateString('pt-BR')}</span>
                      <span className={Number(ped.lucro_empresa) > 0 ? 'text-success font-medium' : ''}>
                        Lucro: {fmtBRL(Number(ped.lucro_empresa || 0))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block bg-card rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Pedido</th>
                        <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Cliente</th>
                        <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Status</th>
                        <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Pagamento</th>
                        <th className="text-right px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Total</th>
                        <th className="text-right px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Lucro</th>
                        <th className="text-center px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((ped) => (
                        <tr key={ped.id} className={`border-b border-border last:border-0 hover:bg-muted/50 transition-colors ${selectedPedido?.id === ped.id ? 'bg-primary/5' : ''}`}>
                          <td className="px-4 py-3">
                            <span className="text-sm font-medium text-foreground font-mono">{ped.numero_pedido}</span>
                            <p className="text-[10px] text-muted-foreground">{new Date(ped.created_at).toLocaleDateString('pt-BR')}</p>
                          </td>
                          <td className="px-4 py-3 text-sm text-foreground">{ped.cliente_nome}</td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${statusPedidoColors[ped.status_pedido] || 'bg-muted text-muted-foreground'}`}>
                              {ped.status_pedido}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${statusPagamentoColors[ped.status_pagamento] || 'bg-muted text-muted-foreground'}`}>
                              {ped.status_pagamento}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-foreground text-right font-medium">{fmtBRL(Number(ped.total))}</td>
                          <td className="px-4 py-3 text-sm text-right">
                            <span className={Number(ped.lucro_empresa) > 0 ? 'text-success font-medium' : 'text-muted-foreground'}>
                              {fmtBRL(Number(ped.lucro_empresa || 0))}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Button size="sm" variant="ghost" onClick={() => setSelectedPedido(selectedPedido?.id === ped.id ? null : ped)} className="h-7 w-7 p-0">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Detail drawer */}
        <aside className={`transition-all duration-500 overflow-hidden rounded-xl border bg-card ${selectedPedido ? 'w-[380px] opacity-100 border-border' : 'w-0 opacity-0 border-0'}`}>
          {selectedPedido && (
            <div className="w-[380px] sticky top-4">
              <div className="p-5 border-b border-border flex items-center justify-between">
                <h3 className="font-display font-bold text-foreground">{selectedPedido.numero_pedido}</h3>
                <button onClick={() => setSelectedPedido(null)} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Cliente</span>
                    <p className="font-medium text-foreground">{selectedPedido.cliente_nome}</p>
                    {selectedPedido.cliente_email && <p className="text-[10px] text-muted-foreground">{selectedPedido.cliente_email}</p>}
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Data</span>
                    <p className="font-medium text-foreground">{new Date(selectedPedido.created_at).toLocaleDateString('pt-BR')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Status Pedido</span>
                    <div className="mt-1">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${statusPedidoColors[selectedPedido.status_pedido]}`}>
                        {selectedPedido.status_pedido}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Pagamento</span>
                    <div className="mt-1">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${statusPagamentoColors[selectedPedido.status_pagamento]}`}>
                        {selectedPedido.status_pagamento}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Items */}
                {loadingItens ? (
                  <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                ) : pedidoItens.length > 0 && (
                  <div className="border-t border-border pt-3 space-y-2">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Itens</h4>
                    <div className="space-y-1.5 max-h-[140px] overflow-y-auto">
                      {pedidoItens.map(item => (
                        <div key={item.id} className="flex justify-between items-center py-1.5 px-2 rounded bg-muted/50 text-sm">
                          <div className="min-w-0 flex-1">
                            <p className="text-foreground truncate text-xs">{item.nome_snapshot}</p>
                            <p className="text-[10px] text-muted-foreground">{item.sku_snapshot} · {item.quantidade}x</p>
                          </div>
                          <span className="text-xs font-bold text-foreground flex-shrink-0">{fmtBRL(Number(item.subtotal))}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t border-border pt-3 space-y-2">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Financeiro</h4>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total do pedido</span>
                      <span className="font-bold text-foreground">{fmtBRL(Number(selectedPedido.total))}</span>
                    </div>
                    {Number(selectedPedido.frete) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Frete</span>
                        <span className="text-foreground">{fmtBRL(Number(selectedPedido.frete))}</span>
                      </div>
                    )}
                    {Number(selectedPedido.desconto) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Desconto</span>
                        <span className="text-destructive">-{fmtBRL(Number(selectedPedido.desconto))}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Lucro bruto</span>
                      <span className="text-foreground">{fmtBRL(Number(selectedPedido.lucro_bruto || 0))}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Comissão Dev (5%)</span>
                      <span className="text-warning">{fmtBRL(Number(selectedPedido.total) * TAXA_COMISSAO)}</span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-1.5">
                      <span className="font-semibold text-foreground">Lucro empresa</span>
                      <span className="font-bold text-success">{fmtBRL(Number(selectedPedido.lucro_empresa || 0))}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="border-t border-border pt-3 space-y-2">
                  {selectedPedido.status_pedido === 'pendente' && selectedPedido.status_pagamento === 'pendente' && (
                    <Button onClick={() => setConfirmingPayment(true)} className="w-full h-11 gap-2 font-bold">
                      <CheckCircle className="h-4 w-4" /> Confirmar Pagamento
                    </Button>
                  )}
                  {selectedPedido.status_pedido === 'confirmado' && selectedPedido.status_pagamento === 'pago' && (
                    <Button onClick={() => setConfirmingShip(true)} variant="outline" className="w-full h-11 gap-2 font-bold">
                      <Truck className="h-4 w-4" /> Registrar Envio
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Confirm Payment Dialog */}
      <ConfirmDialog
        open={confirmingPayment}
        onOpenChange={setConfirmingPayment}
        title="Confirmar Pagamento"
        description={`Isso irá confirmar o pagamento do pedido ${selectedPedido?.numero_pedido}, baixar o estoque dos itens e registrar a comissão DEV (5%). Deseja continuar?`}
        onConfirm={handleConfirmarPagamento}
        confirmLabel={actionLoading ? 'Processando...' : 'Confirmar'}
        variant="default"
      />

      {/* Confirm Ship Dialog */}
      <ConfirmDialog
        open={confirmingShip}
        onOpenChange={setConfirmingShip}
        title="Registrar Envio"
        description={`O pedido ${selectedPedido?.numero_pedido} será marcado como enviado. Deseja continuar?`}
        onConfirm={handleRegistrarEnvio}
        confirmLabel={actionLoading ? 'Processando...' : 'Confirmar Envio'}
        variant="default"
      />
    </div>
  );
}
