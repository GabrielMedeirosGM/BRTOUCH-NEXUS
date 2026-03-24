import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Code2, DollarSign, TrendingUp, Building2, Clock, CheckCircle2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { fmtBRL } from '@/lib/supabase-helpers';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

interface Comissao {
  id: string;
  pedido_id: string;
  empresa_id: string;
  valor_pedido: number;
  taxa_comissao: number;
  valor_comissao: number;
  status: string;
  created_at: string;
  empresas: { nome: string } | null;
}

const anim = (i: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.08 },
});

export default function AdminDev() {
  const [comissoes, setComissoes] = useState<Comissao[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('comissoes_dev')
      .select('*, empresas(nome)')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setComissoes((data as any) || []);
        setLoading(false);
      });
  }, []);

  const totalComissao = comissoes.reduce((s, c) => s + c.valor_comissao, 0);
  const totalPendente = comissoes.filter((c) => c.status === 'pendente').reduce((s, c) => s + c.valor_comissao, 0);
  const totalPago = comissoes.filter((c) => c.status === 'pago').reduce((s, c) => s + c.valor_comissao, 0);
  const totalPedidos = comissoes.reduce((s, c) => s + c.valor_pedido, 0);

  const chartData = (() => {
    const map: Record<string, { mes: string; comissao: number; pedidos: number }> = {};
    comissoes.forEach((c) => {
      const d = new Date(c.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      if (!map[key]) map[key] = { mes: label, comissao: 0, pedidos: 0 };
      map[key].comissao += c.valor_comissao;
      map[key].pedidos += c.valor_pedido;
    });
    return Object.values(map).slice(-12);
  })();

  const porEmpresa = (() => {
    const map: Record<string, { nome: string; total: number; count: number }> = {};
    comissoes.forEach((c) => {
      const nome = c.empresas?.nome || 'Desconhecida';
      if (!map[c.empresa_id]) map[c.empresa_id] = { nome, total: 0, count: 0 };
      map[c.empresa_id].total += c.valor_comissao;
      map[c.empresa_id].count++;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  })();

  if (loading) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-60 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-3">
        <Code2 className="h-6 w-6 md:h-7 md:w-7 text-primary" />
        <h1 className="text-xl md:text-2xl font-display font-bold text-foreground">Painel Dev — Comissões</h1>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4">
        {[
          { label: 'Total Comissões', value: fmtBRL(totalComissao), icon: DollarSign, color: 'text-primary' },
          { label: 'Pendente', value: fmtBRL(totalPendente), icon: Clock, color: 'text-warning' },
          { label: 'Pago', value: fmtBRL(totalPago), icon: CheckCircle2, color: 'text-success' },
          { label: 'Volume Pedidos', value: fmtBRL(totalPedidos), icon: TrendingUp, color: 'text-foreground' },
        ].map((kpi, i) => (
          <motion.div key={kpi.label} {...anim(i)} className="bg-card rounded-xl md:rounded-2xl p-3 md:p-5">
            <div className="flex items-center gap-2 mb-1 md:mb-2">
              <kpi.icon className={`h-3.5 w-3.5 md:h-4 md:w-4 ${kpi.color}`} />
              <span className="text-[9px] md:text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">{kpi.label}</span>
            </div>
            <p className={`text-lg md:text-2xl font-display font-bold ${kpi.color}`}>{kpi.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <motion.div {...anim(4)} className="bg-card rounded-xl md:rounded-2xl p-4 md:p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Evolução de Comissões</h3>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="gradComissao" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="mes" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
              <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => fmtBRL(v)} contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
              <Area type="monotone" dataKey="comissao" stroke="hsl(var(--primary))" fill="url(#gradComissao)" strokeWidth={2} name="Comissão" />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        {/* Per Empresa */}
        <motion.div {...anim(5)} className="bg-card rounded-xl md:rounded-2xl p-4 md:p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" /> Por Empresa
          </h3>
          {porEmpresa.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma comissão registrada.</p>
          ) : (
            <div className="space-y-3">
              {porEmpresa.map((emp) => (
                <div key={emp.nome} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-foreground">{emp.nome}</p>
                    <p className="text-xs text-muted-foreground">{emp.count} pedidos</p>
                  </div>
                  <span className="text-sm font-display font-bold text-primary">{fmtBRL(emp.total)}</span>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Recent */}
        <motion.div {...anim(6)} className="bg-card rounded-xl md:rounded-2xl p-4 md:p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Últimas Comissões</h3>
          {comissoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma comissão registrada.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {comissoes.slice(0, 20).map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2 border-b border-border last:border-0 gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{c.empresas?.nome || '—'}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(c.created_at).toLocaleDateString('pt-BR')} · {c.taxa_comissao}%
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs md:text-sm font-display font-bold text-foreground">{fmtBRL(c.valor_comissao)}</span>
                    <Badge variant={c.status === 'pago' ? 'default' : 'secondary'} className="text-[9px] md:text-[10px]">
                      {c.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
