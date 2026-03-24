import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle, Wrench, ShoppingCart, Package, Clock,
  PlusCircle, LayoutDashboard, FileBarChart,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { fmtBRL, fetchAlertas, resolverAlerta } from '@/lib/supabase-helpers';
import DashboardRelatorios from '@/components/admin/DashboardRelatorios';

const anim = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.08, duration: 0.4 },
});

const statusStyle: Record<string, string> = {
  confirmado: 'bg-success/10 text-success',
  enviado: 'bg-info/10 text-info',
  pendente: 'bg-warning/10 text-warning',
  cancelado: 'bg-destructive/10 text-destructive',
  entregue: 'bg-success/15 text-success',
};

const osStatusStyle: Record<string, string> = {
  em_reparo: 'bg-warning/15 text-warning',
  em_diagnostico: 'bg-info/10 text-info',
  aguardando_peca: 'bg-destructive/10 text-destructive',
  concluida: 'bg-success/10 text-success',
  aberta: 'bg-primary/10 text-primary',
  cancelada: 'bg-muted text-muted-foreground',
};

const osStatusLabel: Record<string, string> = {
  aberta: 'Aberta',
  em_diagnostico: 'Diagnóstico',
  em_reparo: 'Em reparo',
  aguardando_peca: 'Aguard. peça',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

export default function AdminDashboard() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const isDev = profile?.tipo_usuario === 'dev';
  const empresaId = profile?.empresa_id;

  const [loading, setLoading] = useState(true);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [alertas, setAlertas] = useState<any[]>([]);
  const [ordens, setOrdens] = useState<any[]>([]);
  const [itensTriagem, setItensTriagem] = useState(0);
  const [topProdutos, setTopProdutos] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId && !isDev) return;
    loadData();
  }, [empresaId, isDev]);

  useEffect(() => {
    if (!empresaId) return;
    const channel = supabase
      .channel('alertas-realtime')
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'alertas',
        filter: `empresa_id=eq.${empresaId}`,
      }, (payload) => {
        toast({ title: 'Novo alerta', description: (payload.new as any).descricao });
        setAlertas((prev) => [payload.new as any, ...prev]);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [empresaId]);

  async function loadData() {
    setLoading(true);
    try {
      const eid = empresaId!;
      const [pedRes, alertRes, osRes, itensRes, prodRes] = await Promise.all([
        supabase.from('pedidos').select('*').eq('empresa_id', eid).order('created_at', { ascending: false }).limit(20),
        fetchAlertas(eid),
        supabase.from('ordens_servico').select('*, itens(sku_item, modelo, categoria, produtos(nome, imagem_url))').eq('empresa_id', eid).neq('status', 'concluida').neq('status', 'cancelada').order('created_at', { ascending: false }).limit(10),
        supabase.from('itens').select('id', { count: 'exact', head: true }).eq('empresa_id', eid).eq('estado_atual', 'em_triagem'),
        supabase.from('produtos').select('id, nome, sku, preco, imagem_url, destaque, estoque(qtd_atual)').eq('empresa_id', eid).eq('ativo', true).eq('destaque', true).limit(6),
      ]);

      setPedidos(pedRes.data || []);
      setAlertas(alertRes);
      setOrdens(osRes.data || []);
      setItensTriagem(itensRes.count || 0);
      setTopProdutos(prodRes.data || []);

      // Tolerant fetch for logs (won't crash if table isn't created yet)
      try {
        const { data: logsData } = await supabase
          .from('logs_atividades' as any)
          .select('*')
          .eq('empresa_id', eid)
          .order('created_at', { ascending: false })
          .limit(10);
        if (logsData) setLogs(logsData);
      } catch (err) { }

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  const handleResolverAlerta = async (id: string) => {
    if (!profile) return;
    try {
      await resolverAlerta(id, profile.user_id);
      setAlertas((prev) => prev.filter((a) => a.id !== id));
      toast({ title: 'Alerta resolvido' });
    } catch { toast({ title: 'Erro ao resolver', variant: 'destructive' }); }
  };

  const kpis = useMemo(() => {
    const osAbertas = ordens.length;
    const osUrgentes = ordens.filter(o => o.status === 'aguardando_peca').length;
    const pedPendentes = pedidos.filter(p => p.status_pedido === 'pendente').length;
    const alertasCriticos = alertas.filter(a => a.prioridade === 'critica' || a.prioridade === 'alta').length;

    return [
      { label: 'OS Abertas', value: String(osAbertas), sub: `${osUrgentes} urgentes`, icon: Wrench, accent: 'border-l-warning', href: '/admin/assistencia' },
      { label: 'Pedidos Pendentes', value: String(pedPendentes), sub: `${pedidos.length} total`, icon: ShoppingCart, accent: 'border-l-primary', href: '/admin/pedidos' },
      { label: 'Alertas Críticos', value: String(alertasCriticos), sub: `${alertas.length} total`, icon: AlertTriangle, accent: 'border-l-destructive', href: '/admin/estoque' },
      { label: 'Itens em Triagem', value: String(itensTriagem), sub: 'Aguardando', icon: Package, accent: 'border-l-info', href: '/admin/estoque' },
    ];
  }, [ordens, pedidos, alertas, itensTriagem]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-8 w-60" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-5 max-w-7xl mx-auto pb-24 md:pb-8 w-full max-w-full min-w-0 overflow-x-hidden box-border">
      {/* HEADER */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl md:text-3xl font-display font-bold tracking-tight text-foreground">Painel Geral</h1>
          <p className="text-muted-foreground text-xs mt-0.5">Visão operacional em tempo real</p>
        </div>
        <div className="bg-card px-2.5 py-1 border border-border rounded-lg flex items-center gap-1.5 text-xs flex-shrink-0">
          <Clock className="h-3.5 w-3.5 text-primary" />
          <span className="font-medium text-foreground text-[11px]">
            {new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
          </span>
        </div>
      </div>

      {/* TABS */}
      <Tabs defaultValue="painel" className="space-y-5 w-full min-w-0">
        <TabsList className="bg-muted/50 p-1 w-full grid grid-cols-2">
          <TabsTrigger value="painel" className="w-full gap-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm text-xs">
            <LayoutDashboard className="h-3.5 w-3.5" />
            Painel
          </TabsTrigger>
          <TabsTrigger value="relatorios" className="w-full gap-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm text-xs">
            <FileBarChart className="h-3.5 w-3.5" />
            Relatórios
          </TabsTrigger>
        </TabsList>

        {/* TAB: PAINEL */}
        <TabsContent value="painel" className="space-y-4 w-full min-w-0">
          {/* KPI CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full min-w-0">
            {kpis.map((m, i) => (
              <motion.div key={m.label} {...anim(i)} className="min-w-0">
                <Link
                  to={m.href}
                  className={`block bg-card p-3 md:p-5 rounded-xl shadow-sm border-l-4 ${m.accent} hover:shadow-md transition-all group min-w-0 overflow-hidden`}
                >
                  <m.icon className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors mb-1" />
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground leading-tight truncate">{m.label}</p>
                  <h3 className="text-xl md:text-2xl font-display font-bold text-foreground mt-0.5">{m.value}</h3>
                  <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{m.sub}</p>
                </Link>
              </motion.div>
            ))}
          </div>

          {/* PRODUCT HIGHLIGHTS */}
          {topProdutos.length > 0 && (
            <motion.section {...anim(3)} className="bg-card rounded-xl shadow-sm p-4 min-w-0 overflow-hidden">
              <div className="flex items-center justify-between mb-3 gap-2">
                <h2 className="text-xs font-display font-bold uppercase tracking-widest text-muted-foreground">Destaques</h2>
                <Link to="/admin/estoque" className="text-[10px] font-bold text-primary uppercase tracking-widest flex-shrink-0">Ver Estoque</Link>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {topProdutos.slice(0, 4).map(p => {
                  const est = Array.isArray(p.estoque) ? p.estoque[0] : p.estoque;
                  const qtd = est?.qtd_atual ?? 0;
                  return (
                    <div key={p.id} className="min-w-0">
                      <div className="aspect-square rounded-lg bg-muted overflow-hidden mb-1.5">
                        {p.imagem_url ? (
                          <img src={p.imagem_url} alt={p.nome} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Package className="h-5 w-5 text-muted-foreground/30" />
                          </div>
                        )}
                      </div>
                      <p className="text-[11px] font-medium text-foreground truncate">{p.nome}</p>
                      <div className="flex items-center justify-between mt-0.5 gap-1">
                        <span className="text-[10px] font-bold text-primary truncate">{fmtBRL(Number(p.preco))}</span>
                        <span className={`text-[9px] font-bold ${qtd > 5 ? 'text-success' : qtd > 0 ? 'text-warning' : 'text-destructive'}`}>{qtd} un</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.section>
          )}

          {/* OS */}
          <motion.section {...anim(4)} className="bg-card rounded-xl shadow-sm overflow-hidden min-w-0">
            <div className="flex justify-between items-center px-4 py-3.5 border-b border-border">
              <h2 className="text-sm font-display font-bold flex items-center gap-2">
                <span className="w-1.5 h-5 bg-warning inline-block rounded-full" />
                Ordens de Serviço
              </h2>
              <Link to="/admin/assistencia" className="text-[10px] font-bold text-primary uppercase tracking-widest flex-shrink-0">Ver Todas</Link>
            </div>
            {ordens.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Nenhuma OS aberta</p>
            ) : (
              <div className="divide-y divide-border">
                {ordens.slice(0, 5).map(os => {
                  const prodImg = os.itens?.produtos?.[0]?.imagem_url || os.itens?.produtos?.imagem_url;
                  return (
                    <div key={os.id} className="flex items-center gap-2.5 px-4 py-3 hover:bg-muted/50 transition-colors">
                      <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                        {prodImg ? (
                          <img src={prodImg} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Wrench className="h-4 w-4 text-muted-foreground/40" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold text-primary">{os.numero_os}</span>
                          <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${osStatusStyle[os.status] || 'bg-muted text-muted-foreground'}`}>
                            {osStatusLabel[os.status] || os.status}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-foreground truncate mt-0.5">{os.itens?.modelo || os.itens?.sku_item || '—'}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="px-4 py-3 bg-muted/50 border-t border-border">
              <Link to="/admin/assistencia" className="flex items-center justify-center gap-2 text-primary text-xs font-bold uppercase tracking-widest hover:underline">
                <PlusCircle className="h-4 w-4" /> Nova OS
              </Link>
            </div>
          </motion.section>

          {/* PEDIDOS */}
          <motion.section {...anim(5)} className="bg-card rounded-xl shadow-sm overflow-hidden min-w-0">
            <div className="flex justify-between items-center px-4 py-3.5 border-b border-border">
              <h2 className="text-sm font-display font-bold flex items-center gap-2">
                <span className="w-1.5 h-5 bg-primary inline-block rounded-full" />
                Últimos Pedidos
              </h2>
              <Link to="/admin/pedidos" className="text-[10px] font-bold text-primary uppercase tracking-widest flex-shrink-0">Ver Todos</Link>
            </div>
            {pedidos.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Nenhum pedido registrado.</p>
            ) : (
              <>
                {/* Mobile */}
                <div className="divide-y divide-border md:hidden">
                  {pedidos.slice(0, 4).map(p => (
                    <div key={p.id} className="px-4 py-3 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono font-bold text-muted-foreground">{p.numero_pedido}</span>
                          <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${statusStyle[p.status_pedido] || 'bg-muted text-muted-foreground'}`}>
                            {p.status_pedido}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">{p.cliente_nome}</p>
                      </div>
                      <span className="text-sm font-display font-bold text-foreground flex-shrink-0">{fmtBRL(Number(p.total))}</span>
                    </div>
                  ))}
                </div>
                {/* Desktop */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-border bg-muted/50">
                        {['Pedido', 'Cliente', 'Status', 'Valor'].map(h => (
                          <th key={h} className="px-5 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {pedidos.slice(0, 4).map(p => (
                        <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-5 py-3 text-xs font-bold text-muted-foreground">{p.numero_pedido}</td>
                          <td className="px-5 py-3 text-sm font-medium truncate max-w-[120px] text-foreground">{p.cliente_nome}</td>
                          <td className="px-5 py-3">
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${statusStyle[p.status_pedido] || 'bg-muted text-muted-foreground'}`}>{p.status_pedido}</span>
                          </td>
                          <td className="px-5 py-3 text-sm font-bold font-display text-foreground">{fmtBRL(Number(p.total))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </motion.section>

          {/* ALERTAS */}
          <motion.section {...anim(6)} className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
            <div className="px-4 py-3.5 border-b border-border flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <h2 className="text-sm font-display font-bold">Alertas Ativos</h2>
              {alertas.length > 0 && (
                <span className="ml-auto bg-destructive/10 text-destructive text-[10px] font-bold px-2 py-0.5 rounded-full">{alertas.length}</span>
              )}
            </div>
            {alertas.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Sem alertas</p>
            ) : (
              <div className="px-4 py-2 space-y-1 max-h-[250px] overflow-y-auto">
                {alertas.slice(0, 8).map(alerta => (
                  <div key={alerta.id} className="flex justify-between items-center py-2.5 border-b border-border/50 last:border-0 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {(alerta.prioridade === 'critica' || alerta.prioridade === 'alta') && (
                        <span className="w-1.5 h-1.5 rounded-full bg-destructive flex-shrink-0" />
                      )}
                      <span className="text-sm text-foreground truncate">{alerta.descricao}</span>
                    </div>
                    <button onClick={() => handleResolverAlerta(alerta.id)} className="text-[10px] font-bold text-primary ml-2 hover:underline flex-shrink-0">
                      Resolver
                    </button>
                  </div>
                ))}
              </div>
            )}
          </motion.section>

          {/* LOGS DE ATIVIDADES (OS ENCERRAMENTOS) */}
          <motion.section {...anim(7)} className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
            <div className="px-4 py-3.5 border-b border-border flex items-center gap-2">
              <FileBarChart className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-display font-bold">Últimas Atividades (Logs)</h2>
            </div>
            {logs.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Nenhum log registrado recentemente.</p>
            ) : (
              <div className="divide-y divide-border/50 max-h-[300px] overflow-y-auto">
                {logs.map(log => (
                  <div key={log.id} className="px-4 py-3 flex flex-col gap-1 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">{log.acao}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(log.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    </div>
                    <p className="text-xs text-foreground mt-0.5">{log.descricao}</p>
                  </div>
                ))}
              </div>
            )}
          </motion.section>

          {/* DEV SHORTCUT */}
          {isDev && (
            <motion.div {...anim(8)} className="bg-primary/5 p-4 rounded-xl border border-primary/20 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-display font-bold text-foreground">Dev Panel</h2>
                <p className="text-[11px] mt-0.5 text-muted-foreground">Comissões e métricas</p>
              </div>
              <Link to="/admin/dev" className="bg-primary text-primary-foreground px-4 py-2 rounded-lg font-bold text-xs uppercase tracking-widest hover:brightness-110 transition-all flex-shrink-0">
                Acessar
              </Link>
            </motion.div>
          )}
        </TabsContent>

        {/* TAB: RELATÓRIOS */}
        <TabsContent value="relatorios">
          <DashboardRelatorios />
        </TabsContent>
      </Tabs>
    </div>
  );
}
