import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Boxes, Search, Plus, Eye, Trash2, RefreshCw, AlertTriangle, CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from '@/components/ui/sheet';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { fmtBRL } from '@/lib/supabase-helpers';
import EmptyState from '@/components/EmptyState';
import { KPISkeleton, ListSkeleton } from '@/components/LoadingSkeleton';

export default function AdminPecas() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const empresaId = profile?.empresa_id;

  const [loading, setLoading] = useState(true);
  const [pecas, setPecas] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nome: '', sku: '', descricao: '', custo_unitario: '', qtd_atual: '', qtd_minima: '1', local_armazem: 'pecas',
  });

  const loadPecas = useCallback(async () => {
    if (!empresaId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('estoque_pecas')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('nome');
      if (error) throw error;
      setPecas(data || []);
    } catch (e: any) {
      toast({ title: 'Erro ao carregar peças', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [empresaId]);

  useEffect(() => { loadPecas(); }, [loadPecas]);

  const filtered = useMemo(() => {
    return pecas.filter(p => {
      const s = search.toLowerCase();
      return p.nome.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s);
    });
  }, [pecas, search]);

  const kpis = useMemo(() => {
    const total = pecas.reduce((s, p) => s + p.qtd_atual, 0);
    const valorTotal = pecas.reduce((s, p) => s + p.qtd_atual * Number(p.custo_unitario), 0);
    const baixo = pecas.filter(p => (p.qtd_atual - p.qtd_reservada) <= p.qtd_minima).length;
    const semEstoque = pecas.filter(p => (p.qtd_atual - p.qtd_reservada) <= 0).length;
    return [
      { label: 'Total Peças', value: String(total), icon: Boxes, accent: 'border-l-primary' },
      { label: 'Valor Total', value: fmtBRL(valorTotal), icon: CheckCircle2, accent: 'border-l-success' },
      { label: 'Estoque Baixo', value: String(baixo), icon: AlertTriangle, accent: 'border-l-warning' },
      { label: 'Sem Estoque', value: String(semEstoque), icon: AlertTriangle, accent: 'border-l-destructive' },
    ];
  }, [pecas]);

  const handleCreate = async () => {
    if (!empresaId || !form.nome || !form.sku) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('estoque_pecas').insert({
        empresa_id: empresaId,
        nome: form.nome,
        sku: form.sku,
        descricao: form.descricao || null,
        custo_unitario: parseFloat(form.custo_unitario) || 0,
        qtd_atual: parseInt(form.qtd_atual) || 0,
        qtd_minima: parseInt(form.qtd_minima) || 1,
        local_armazem: form.local_armazem || 'pecas',
      });
      if (error) throw error;
      toast({ title: 'Peça cadastrada' });
      setCreateOpen(false);
      setForm({ nome: '', sku: '', descricao: '', custo_unitario: '', qtd_atual: '', qtd_minima: '1', local_armazem: 'pecas' });
      loadPecas();
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <KPISkeleton count={4} />
        <ListSkeleton rows={8} />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto overflow-x-hidden pb-24 md:pb-8">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Banco de Peças</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Gestão do estoque de peças e componentes</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadPecas} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Atualizar
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Nova Peça
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi, i) => (
          <motion.div key={kpi.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
            className={`bg-card rounded-xl p-4 border-l-4 ${kpi.accent} shadow-sm`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{kpi.label}</span>
              <kpi.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <span className="text-xl font-display font-bold text-foreground">{kpi.value}</span>
          </motion.div>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar peça por nome ou SKU..." className="pl-9" />
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState title="Nenhuma peça encontrada" description="Cadastre novas peças ou ajuste a busca." icon={Boxes} />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((pc) => {
              const disp = pc.qtd_atual - pc.qtd_reservada;
              const isLow = disp <= pc.qtd_minima;
              const isZero = disp <= 0;
              return (
                <div key={pc.id} className="bg-card rounded-xl p-4 border border-border shadow-sm space-y-2" onClick={() => setSelected(pc)}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-muted-foreground">{pc.sku}</span>
                    {isZero ? (
                      <Badge variant="destructive" className="text-[10px]">Sem estoque</Badge>
                    ) : isLow ? (
                      <Badge variant="outline" className="text-[10px] border-warning text-warning">Baixo</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">OK</Badge>
                    )}
                  </div>
                  <p className="text-sm font-medium text-foreground">{pc.nome}</p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Disponível: <strong className="text-foreground">{disp}</strong></span>
                    <span>{fmtBRL(Number(pc.custo_unitario))}/un</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-card rounded-xl overflow-hidden shadow-sm border border-border">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Peça</th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">SKU</th>
                  <th className="text-right px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Disponível</th>
                  <th className="text-right px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Mínimo</th>
                  <th className="text-right px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Custo Un.</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Status</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((pc) => {
                  const disp = pc.qtd_atual - pc.qtd_reservada;
                  const isLow = disp <= pc.qtd_minima;
                  const isZero = disp <= 0;
                  return (
                    <tr key={pc.id} className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{pc.nome}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{pc.sku}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-bold text-sm ${isZero ? 'text-destructive' : isLow ? 'text-warning' : 'text-foreground'}`}>{disp}</span>
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-muted-foreground">{pc.qtd_minima}</td>
                      <td className="px-4 py-3 text-right text-sm text-foreground">{fmtBRL(Number(pc.custo_unitario))}</td>
                      <td className="px-4 py-3 text-center">
                        {isZero ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-destructive/10 text-destructive">
                            <AlertTriangle className="h-3 w-3" /> Esgotado
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-warning/10 text-warning">
                            <AlertTriangle className="h-3 w-3" /> Baixo
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-success/10 text-success">OK</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Button size="sm" variant="ghost" onClick={() => setSelected(pc)} className="h-7 w-7 p-0">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Detail Sheet */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="font-display">Detalhes da Peça</SheetTitle>
          </SheetHeader>
          {selected && (
            <div className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Nome</span>
                  <p className="font-bold text-foreground">{selected.nome}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">SKU</span>
                  <p className="font-bold font-mono text-foreground">{selected.sku}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Em Estoque</span>
                  <p className="font-bold text-foreground">{selected.qtd_atual}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Reservadas</span>
                  <p className="font-bold text-foreground">{selected.qtd_reservada}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Disponível</span>
                  <p className="font-bold text-foreground">{selected.qtd_atual - selected.qtd_reservada}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Custo Unitário</span>
                  <p className="font-bold text-foreground">{fmtBRL(Number(selected.custo_unitario))}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Mínimo</span>
                  <p className="font-bold text-foreground">{selected.qtd_minima}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Local</span>
                  <p className="font-bold text-foreground">{selected.local_armazem || '—'}</p>
                </div>
              </div>
              {selected.descricao && (
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Descrição</span>
                  <p className="text-sm text-foreground mt-1">{selected.descricao}</p>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Nova Peça</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Nome *</Label>
                <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Ex: Tela LCD 15&quot;" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">SKU *</Label>
                <Input value={form.sku} onChange={e => setForm(f => ({ ...f, sku: e.target.value }))} placeholder="PCA-001" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Descrição</Label>
              <Input value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} placeholder="Descrição opcional" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Custo (R$)</Label>
                <Input type="number" value={form.custo_unitario} onChange={e => setForm(f => ({ ...f, custo_unitario: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Qtd Inicial</Label>
                <Input type="number" value={form.qtd_atual} onChange={e => setForm(f => ({ ...f, qtd_atual: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Qtd Mínima</Label>
                <Input type="number" value={form.qtd_minima} onChange={e => setForm(f => ({ ...f, qtd_minima: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={!form.nome || !form.sku || saving}>
              {saving ? 'Salvando...' : 'Cadastrar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
