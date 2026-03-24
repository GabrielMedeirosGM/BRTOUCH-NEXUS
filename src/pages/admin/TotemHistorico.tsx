import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { Search } from 'lucide-react';
import DashboardTotem from '@/components/admin/DashboardTotem';

type MainTab = 'retirada' | 'historico';

type RetiradaHistorico = {
  id: string;
  created_at: string;
  tipo_item: 'produto' | 'peca';
  nome_item: string;
  sku_item: string;
  quantidade: number;
  motivo: string;
  os_vinculada: string | null;
  status: 'confirmada' | 'bloqueada' | 'cancelada';
  operador_id: string;
};

type KPITotem = {
  totalRetiradas: number;
  totalBloqueadas: number;
  totalItensRetirados: number;
};

const POR_PAGINA = 20;

export default function TotemHistoricoPage() {
  const { profile } = useAuth();
  const [mainTab, setMainTab] = useState<MainTab>('retirada');
  const [retiradas, setRetiradas] = useState<RetiradaHistorico[]>([]);
  const [kpis, setKpis] = useState<KPITotem>({ totalRetiradas: 0, totalBloqueadas: 0, totalItensRetirados: 0 });
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [filtroPeriodo, setFiltroPeriodo] = useState('7d');
  const [pagina, setPagina] = useState(1);
  const [totalRegistros, setTotalRegistros] = useState(0);
  const [operadorNames, setOperadorNames] = useState<Record<string, string>>({});

  const carregarDados = useCallback(async () => {
    if (!profile?.empresa_id) return;
    setLoading(true);
    try {
      const agora = new Date();
      const dataInicio = new Date();
      switch (filtroPeriodo) {
        case '1d': dataInicio.setDate(agora.getDate() - 1); break;
        case '7d': dataInicio.setDate(agora.getDate() - 7); break;
        case '30d': dataInicio.setDate(agora.getDate() - 30); break;
        case '90d': dataInicio.setDate(agora.getDate() - 90); break;
        default: dataInicio.setFullYear(2000);
      }

      let query = supabase
        .from('totem_retiradas')
        .select('*', { count: 'exact' })
        .eq('empresa_id', profile.empresa_id)
        .gte('created_at', dataInicio.toISOString())
        .order('created_at', { ascending: false })
        .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);

      if (filtroStatus !== 'todos') query = query.eq('status', filtroStatus);
      if (busca.trim()) query = query.or(`nome_item.ilike.%${busca}%,sku_item.ilike.%${busca}%`);

      const { data, error, count } = await query;

      if (!error && data) {
        setRetiradas(data as RetiradaHistorico[]);
        setTotalRegistros(count || 0);

        const operadorIds = [...new Set(data.map(r => r.operador_id))];
        if (operadorIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('user_id, nome')
            .in('user_id', operadorIds);
          if (profiles) {
            const nameMap: Record<string, string> = {};
            profiles.forEach(p => { nameMap[p.user_id] = p.nome; });
            setOperadorNames(nameMap);
          }
        }
      }

      const { data: kpiData } = await supabase
        .from('totem_retiradas')
        .select('status, quantidade')
        .eq('empresa_id', profile.empresa_id)
        .gte('created_at', dataInicio.toISOString());

      if (kpiData) {
        const confirmadas = kpiData.filter(r => r.status === 'confirmada');
        const bloqueadas = kpiData.filter(r => r.status === 'bloqueada');
        setKpis({
          totalRetiradas: confirmadas.length,
          totalBloqueadas: bloqueadas.length,
          totalItensRetirados: confirmadas.reduce((acc, r) => acc + r.quantidade, 0),
        });
      }
    } finally {
      setLoading(false);
    }
  }, [profile?.empresa_id, filtroPeriodo, filtroStatus, busca, pagina]);

  useEffect(() => { if (mainTab === 'historico') carregarDados(); }, [carregarDados, mainTab]);
  useEffect(() => { setPagina(1); }, [filtroStatus, filtroPeriodo, busca]);

  const totalPaginas = Math.ceil(totalRegistros / POR_PAGINA);

  function corStatus(status: string) {
    switch (status) {
      case 'confirmada': return 'bg-success/10 text-success border-success/30';
      case 'bloqueada': return 'bg-destructive/10 text-destructive border-destructive/30';
      default: return 'bg-muted text-muted-foreground';
    }
  }

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6 lg:p-8 max-w-[1440px] mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Totem de Retirada</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Registrar retiradas e auditoria</p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-muted p-1 rounded-xl w-fit overflow-x-auto">
        {([
          { key: 'retirada' as MainTab, label: 'Nova Retirada' },
          { key: 'historico' as MainTab, label: 'Histórico' },
        ]).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setMainTab(key)}
            className={`px-4 md:px-5 py-2 rounded-lg text-xs md:text-sm font-medium transition-all whitespace-nowrap ${
              mainTab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mainTab === 'retirada' ? (
        <DashboardTotem />
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-3 gap-2 md:gap-4">
            {[
              { label: 'Confirmadas', value: kpis.totalRetiradas, accent: 'border-l-success' },
              { label: 'Itens retirados', value: kpis.totalItensRetirados, accent: 'border-l-primary' },
              { label: 'Bloqueadas', value: kpis.totalBloqueadas, accent: 'border-l-destructive' },
            ].map(kpi => (
              <Card key={kpi.label} className={`border-l-4 ${kpi.accent}`}>
                <CardContent className="p-3 md:pt-4 md:pb-4">
                  <p className="text-muted-foreground text-[9px] md:text-[10px] uppercase tracking-widest mb-1">{kpi.label}</p>
                  <p className="text-xl md:text-2xl font-display font-bold text-foreground">{kpi.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Filters */}
          <Card>
            <CardContent className="p-3 md:pt-4 md:pb-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 md:gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar item ou SKU..." className="pl-9" />
                </div>
                <Select value={filtroPeriodo} onValueChange={setFiltroPeriodo}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1d">Último dia</SelectItem>
                    <SelectItem value="7d">7 dias</SelectItem>
                    <SelectItem value="30d">30 dias</SelectItem>
                    <SelectItem value="90d">90 dias</SelectItem>
                    <SelectItem value="todos">Tudo</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="confirmada">Confirmadas</SelectItem>
                    <SelectItem value="bloqueada">Bloqueadas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Table */}
          <Card>
            <CardContent className="p-0">
              {loading ? (
                <div className="flex items-center justify-center h-48">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : retiradas.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <p className="text-3xl mb-3">📋</p>
                  <p>Nenhuma retirada encontrada</p>
                </div>
              ) : (
                <>
                  {/* Mobile: cards */}
                  <div className="md:hidden divide-y divide-border">
                    {retiradas.map(r => (
                      <div key={r.id} className={`p-3 ${r.status === 'bloqueada' ? 'bg-destructive/5' : ''}`}>
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{r.nome_item}</p>
                            <p className="text-[10px] text-muted-foreground">{r.sku_item}</p>
                          </div>
                          <Badge className={`text-[10px] shrink-0 ${corStatus(r.status)}`}>{r.status}</Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <div className="flex items-center gap-2">
                            <span className={`font-bold text-sm ${r.status === 'bloqueada' ? 'text-destructive line-through' : 'text-success'}`}>{r.quantidade}x</span>
                            <span>·</span>
                            <span>{operadorNames[r.operador_id] || '—'}</span>
                          </div>
                          <span>{new Date(r.created_at).toLocaleDateString('pt-BR')}</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-1 truncate">{r.motivo}</p>
                      </div>
                    ))}
                  </div>

                  {/* Desktop: table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          {['Data/Hora', 'Tipo', 'Item', 'Qtd', 'Operador', 'Motivo', 'OS', 'Status'].map(h => (
                            <th key={h} className="text-left px-4 py-3 text-muted-foreground text-[10px] uppercase tracking-widest font-medium">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {retiradas.map(r => (
                          <tr key={r.id} className={`border-b border-border/50 hover:bg-muted/30 transition-colors ${r.status === 'bloqueada' ? 'bg-destructive/5' : ''}`}>
                            <td className="px-4 py-3 text-foreground whitespace-nowrap">
                              <p>{new Date(r.created_at).toLocaleDateString('pt-BR')}</p>
                              <p className="text-muted-foreground text-xs">{new Date(r.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="outline" className="text-xs">{r.tipo_item === 'produto' ? 'PRODUTO' : 'PEÇA'}</Badge>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-foreground font-medium">{r.nome_item}</p>
                              <p className="text-muted-foreground text-xs">{r.sku_item}</p>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className={`font-bold text-lg ${r.status === 'bloqueada' ? 'text-destructive line-through' : 'text-success'}`}>{r.quantidade}</span>
                            </td>
                            <td className="px-4 py-3 text-foreground text-sm">{operadorNames[r.operador_id] || '—'}</td>
                            <td className="px-4 py-3 text-muted-foreground max-w-[200px]">
                              <p className="truncate text-xs" title={r.motivo}>{r.motivo}</p>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground text-xs">{r.os_vinculada || '—'}</td>
                            <td className="px-4 py-3">
                              <Badge className={`text-xs ${corStatus(r.status)}`}>{r.status}</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {totalPaginas > 1 && (
                <div className="flex items-center justify-between px-3 md:px-4 py-3 border-t border-border">
                  <span className="text-muted-foreground text-[10px] md:text-xs">{totalRegistros} registros · Pág. {pagina}/{totalPaginas}</span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPagina(p => Math.max(1, p - 1))} disabled={pagina === 1} className="text-xs h-8">Anterior</Button>
                    <Button variant="outline" size="sm" onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))} disabled={pagina === totalPaginas} className="text-xs h-8">Próximo</Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
