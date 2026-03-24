import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Wrench, Clock, CheckCircle2, AlertTriangle, Play, Package,
  ChevronRight, RefreshCw, User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  aberta:          { label: 'Aberta',       color: 'text-info',        bg: 'bg-info/10' },
  em_diagnostico:  { label: 'Diagnóstico',  color: 'text-primary',     bg: 'bg-primary/10' },
  aguardando_peca: { label: 'Aguard. Peça', color: 'text-warning',     bg: 'bg-warning/10' },
  em_reparo:       { label: 'Em Reparo',    color: 'text-amber-500',   bg: 'bg-amber-500/10' },
  concluida:       { label: 'Concluída',    color: 'text-success',     bg: 'bg-success/10' },
  cancelada:       { label: 'Cancelada',    color: 'text-destructive', bg: 'bg-destructive/10' },
};

const anim = (i: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06 },
});

export default function TecnicoDashboard() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const empresaId = profile?.empresa_id;

  const [loading, setLoading] = useState(true);
  const [ordens, setOrdens] = useState<any[]>([]);
  const [historico, setHistorico] = useState<any[]>([]);

  const loadData = useCallback(async () => {
    if (!empresaId) return;
    setLoading(true);
    try {
      const [osAtivas, osHistorico] = await Promise.all([
        supabase
          .from('ordens_servico')
          .select('*, itens(sku_item, marca, modelo, categoria)')
          .eq('empresa_id', empresaId)
          .not('status', 'in', '("concluida","cancelada")')
          .order('created_at', { ascending: false }),
        supabase
          .from('ordens_servico')
          .select('*, itens(sku_item, marca, modelo, categoria)')
          .eq('empresa_id', empresaId)
          .in('status', ['concluida', 'cancelada'])
          .order('data_conclusao', { ascending: false })
          .limit(20),
      ]);
      setOrdens(osAtivas.data || []);
      setHistorico(osHistorico.data || []);
    } catch {
      toast({ title: 'Erro ao carregar dados', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [empresaId]);

  useEffect(() => { loadData(); }, [loadData]);

  const kpis = useMemo(() => {
    const ativas = ordens.length;
    const emReparo = ordens.filter(o => o.status === 'em_reparo').length;
    const aguardando = ordens.filter(o => o.status === 'aguardando_peca').length;
    const concluidasHoje = historico.filter(o => {
      if (!o.data_conclusao) return false;
      const d = new Date(o.data_conclusao);
      const today = new Date();
      return d.toDateString() === today.toDateString();
    }).length;
    return [
      { label: 'OS Ativas', value: ativas, icon: Wrench, accent: 'border-l-primary', bg: 'bg-primary/10' },
      { label: 'Em Reparo', value: emReparo, icon: Play, accent: 'border-l-warning', bg: 'bg-warning/10' },
      { label: 'Aguard. Peça', value: aguardando, icon: AlertTriangle, accent: 'border-l-destructive', bg: 'bg-destructive/10' },
      { label: 'Concluídas Hoje', value: concluidasHoje, icon: CheckCircle2, accent: 'border-l-success', bg: 'bg-success/10' },
    ];
  }, [ordens, historico]);

  const getDaysOpen = (createdAt: string) => {
    const diff = Date.now() - new Date(createdAt).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-display font-bold text-foreground">
              Olá, {profile?.nome?.split(' ')[0] || 'Técnico'}
            </h1>
            <p className="text-muted-foreground text-xs">Painel do Técnico • {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadData} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Atualizar
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi, i) => (
          <motion.div key={kpi.label} {...anim(i)}
            className={`bg-card rounded-xl p-4 border-l-4 ${kpi.accent} shadow-sm`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{kpi.label}</span>
              <div className={`p-1.5 rounded-lg ${kpi.bg}`}>
                <kpi.icon className="h-3.5 w-3.5 text-foreground" />
              </div>
            </div>
            <span className="text-2xl font-display font-bold text-foreground">{kpi.value}</span>
          </motion.div>
        ))}
      </div>

      {/* Fila de OS */}
      <motion.section {...anim(4)} className="bg-card rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 md:px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-display font-bold flex items-center gap-2">
            <span className="w-1.5 h-5 bg-warning rounded-full inline-block" />
            Fila de Trabalho
          </h2>
          <Link to="/admin/assistencia" className="text-[10px] font-bold text-primary uppercase tracking-widest">
            Ver Todas
          </Link>
        </div>

        {ordens.length === 0 ? (
          <div className="py-12 text-center">
            <CheckCircle2 className="h-10 w-10 mx-auto text-success/40 mb-3" />
            <p className="text-sm text-muted-foreground">Nenhuma OS pendente. Bom trabalho!</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {ordens.map((os) => {
              const cfg = STATUS_CONFIG[os.status] || STATUS_CONFIG.aberta;
              const days = getDaysOpen(os.created_at);
              return (
                <Link
                  key={os.id}
                  to="/admin/assistencia"
                  className="flex items-center gap-3 px-4 md:px-5 py-3.5 hover:bg-muted/50 transition-colors group"
                >
                  {/* Status indicator */}
                  <div className={`h-9 w-9 rounded-lg ${cfg.bg} flex items-center justify-center flex-shrink-0`}>
                    <Wrench className={`h-4 w-4 ${cfg.color}`} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">{os.numero_os}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${cfg.bg} ${cfg.color}`}>
                        {cfg.label}
                      </span>
                    </div>
                    <p className="text-sm text-foreground truncate mt-0.5">
                      {os.itens?.marca || ''} {os.itens?.modelo || os.itens?.sku_item || 'Item'}
                    </p>
                    <div className="flex items-center gap-3 mt-0.5 text-[10px] text-muted-foreground">
                      <span className="capitalize">{os.itens?.categoria}</span>
                      <span className={days > 7 ? 'text-destructive font-bold' : ''}>
                        <Clock className="h-3 w-3 inline mr-0.5" />{days}d aberta
                      </span>
                    </div>
                  </div>

                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors flex-shrink-0" />
                </Link>
              );
            })}
          </div>
        )}
      </motion.section>

      {/* Histórico recente */}
      <motion.section {...anim(5)} className="bg-card rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 md:px-5 py-4 border-b border-border">
          <h2 className="text-sm font-display font-bold flex items-center gap-2">
            <span className="w-1.5 h-5 bg-success rounded-full inline-block" />
            Histórico Recente
          </h2>
        </div>

        {historico.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Nenhum registro ainda.</p>
        ) : (
          <div className="divide-y divide-border">
            {historico.slice(0, 5).map((os) => {
              const cfg = STATUS_CONFIG[os.status] || STATUS_CONFIG.concluida;
              return (
                <div key={os.id} className="flex items-center gap-3 px-4 md:px-5 py-3">
                  <div className={`h-8 w-8 rounded-lg ${cfg.bg} flex items-center justify-center flex-shrink-0`}>
                    {os.resultado === 'reparado' ? (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-destructive" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {os.numero_os} — {os.itens?.modelo || os.itens?.sku_item}
                    </p>
                    <p className="text-[10px] text-muted-foreground capitalize">
                      {os.resultado?.replace('_', ' ') || os.status} • {os.data_conclusao ? new Date(os.data_conclusao).toLocaleDateString('pt-BR') : '—'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.section>

      {/* Quick actions */}
      <motion.div {...anim(6)} className="grid grid-cols-2 gap-3">
        <Link to="/admin/assistencia" className="bg-card rounded-xl p-4 border border-border hover:border-primary/50 transition-colors group">
          <Wrench className="h-5 w-5 text-primary mb-2" />
          <p className="text-sm font-bold text-foreground">Abrir OS</p>
          <p className="text-[10px] text-muted-foreground">Gerenciar ordens de serviço</p>
        </Link>
        <Link to="/admin/pecas" className="bg-card rounded-xl p-4 border border-border hover:border-primary/50 transition-colors group">
          <Package className="h-5 w-5 text-primary mb-2" />
          <p className="text-sm font-bold text-foreground">Banco de Peças</p>
          <p className="text-[10px] text-muted-foreground">Consultar peças disponíveis</p>
        </Link>
      </motion.div>
    </div>
  );
}
