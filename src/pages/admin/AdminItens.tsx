import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  ClipboardList, Search, Plus, Eye, Trash2, RefreshCw,
  Package, AlertTriangle, CheckCircle2, Clock, PackagePlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from '@/components/ui/sheet';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import EmptyState from '@/components/EmptyState';
import { KPISkeleton, ListSkeleton } from '@/components/LoadingSkeleton';
import ConfirmDialog from '@/components/ConfirmDialog';
import { fmtBRL } from '@/lib/supabase-helpers';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const CATEGORIAS = ['cpu', 'monitor', 'impressora', 'totem', 'periferico', 'outro'];
const ESTADOS_ENTRADA = ['funcional', 'defeito_leve', 'defeito_grave', 'desconhecido'];
const ESTADOS_ITEM = ['em_triagem', 'funcional', 'em_reparo', 'reparado', 'sem_viabilidade', 'desmontado'];

const estadoColors: Record<string, string> = {
  em_triagem: 'bg-warning/10 text-warning',
  funcional: 'bg-success/10 text-success',
  em_reparo: 'bg-primary/10 text-primary',
  reparado: 'bg-success/10 text-success',
  sem_viabilidade: 'bg-destructive/10 text-destructive',
  desmontado: 'bg-muted text-muted-foreground',
};

export default function AdminItens() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const empresaId = profile?.empresa_id;

  const [loading, setLoading] = useState(true);
  const [itens, setItens] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [estadoFilter, setEstadoFilter] = useState('all');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Lote create dialog
  const [createLoteOpen, setCreateLoteOpen] = useState(false);
  const [loteForm, setLoteForm] = useState({ fornecedor: '', qtd: '', custo: '', notas: '' });
  const [savingLote, setSavingLote] = useState(false);

  const [form, setForm] = useState({
    categoria: 'cpu',
    marca: '',
    modelo: '',
    numero_serie: '',
    sku_item: '',
    estado_entrada: 'desconhecido',
    custo_aquisicao: '',
    fornecedor: '',
    notas_triagem: '',
  });

  const loadItens = useCallback(async () => {
    if (!empresaId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('itens')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) throw error;
      setItens(data || []);
    } catch (e: any) {
      toast({ title: 'Erro ao carregar itens', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [empresaId, toast]);

  useEffect(() => {
    loadItens();
  }, [loadItens]);

  const filtered = useMemo(() => {
    return itens.filter((item) => {
      const s = search.toLowerCase();
      const matchSearch = (item.sku_item || '').toLowerCase().includes(s)
        || (item.modelo || '').toLowerCase().includes(s)
        || (item.marca || '').toLowerCase().includes(s);
      const matchCat = catFilter === 'all' || item.categoria === catFilter;
      const matchEstado = estadoFilter === 'all' || item.estado_atual === estadoFilter;
      return matchSearch && matchCat && matchEstado;
    });
  }, [itens, search, catFilter, estadoFilter]);

  const kpis = useMemo(() => {
    const total = itens.length;
    const emTriagem = itens.filter((i) => i.estado_atual === 'em_triagem').length;
    const funcionais = itens.filter((i) => i.estado_atual === 'funcional' || i.estado_atual === 'reparado').length;
    const emReparo = itens.filter((i) => i.estado_atual === 'em_reparo').length;

    return [
      { label: 'Total Itens', value: total, icon: Package, accent: 'border-l-primary' },
      { label: 'Em Triagem', value: emTriagem, icon: Clock, accent: 'border-l-warning' },
      { label: 'Funcionais', value: funcionais, icon: CheckCircle2, accent: 'border-l-success' },
      { label: 'Em Reparo', value: emReparo, icon: AlertTriangle, accent: 'border-l-destructive' },
    ];
  }, [itens]);

  const handleCreate = async () => {
    if (!empresaId || !form.sku_item.trim()) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('itens').insert({
        empresa_id: empresaId,
        categoria: form.categoria as any,
        marca: form.marca || null,
        modelo: form.modelo || null,
        numero_serie: form.numero_serie || null,
        sku_item: form.sku_item,
        estado_entrada: form.estado_entrada as any,
        custo_aquisicao: Number(form.custo_aquisicao) || 0,
        fornecedor: form.fornecedor || null,
        notas_triagem: form.notas_triagem || null,
      });

      if (error) throw error;
      toast({ title: 'Item cadastrado com sucesso' });
      setCreateOpen(false);
      setForm({
        categoria: 'cpu', marca: '', modelo: '', numero_serie: '', sku_item: '',
        estado_entrada: 'desconhecido', custo_aquisicao: '', fornecedor: '', notas_triagem: '',
      });
      loadItens();
    } catch (e: any) {
      toast({ title: 'Erro ao cadastrar item', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateLote = async () => {
    if (!empresaId) return;
    setSavingLote(true);
    try {
      const { error } = await supabase.from('lotes').insert({
        empresa_id: empresaId,
        fornecedor: loteForm.fornecedor || null,
        quantidade_total: parseInt(loteForm.qtd) || 0,
        custo_total: parseFloat(loteForm.custo) || 0,
        notas: loteForm.notas || null,
      });

      if (error) throw error;
      toast({ title: 'Lote criado com sucesso' });
      setCreateLoteOpen(false);
      setLoteForm({ fornecedor: '', qtd: '', custo: '', notas: '' });
    } catch (e: any) {
      toast({ title: 'Erro ao criar lote', description: e.message, variant: 'destructive' });
    } finally {
      setSavingLote(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('itens').delete().eq('id', deleteId);
      if (error) throw error;
      toast({ title: 'Item removido' });
      setDeleteId(null);
      if (selectedItem?.id === deleteId) setSelectedItem(null);
      loadItens();
    } catch (e: any) {
      toast({ title: 'Erro ao excluir item', description: e.message, variant: 'destructive' });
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
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Entrada de Itens</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Cadastro e triagem de itens recebidos</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadItens} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Atualizar
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCreateLoteOpen(true)} className="gap-1.5">
            <PackagePlus className="h-3.5 w-3.5" /> Novo Lote
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Novo Item
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi, i) => (
          <motion.div key={kpi.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className={`bg-card rounded-xl p-4 border-l-4 ${kpi.accent} shadow-sm`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{kpi.label}</span>
              <kpi.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <span className="text-xl font-display font-bold text-foreground">{kpi.value}</span>
          </motion.div>
        ))}
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="SKU, marca ou modelo..." className="pl-9" />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Categoria" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {CATEGORIAS.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={estadoFilter} onValueChange={setEstadoFilter}>
          <SelectTrigger className="w-[170px]"><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {ESTADOS_ITEM.map((e) => <SelectItem key={e} value={e} className="capitalize">{e.replace(/_/g, ' ')}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="Nenhum item encontrado" description="Ajuste os filtros ou cadastre um novo item." icon={ClipboardList} />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((item) => (
              <div key={item.id} className="bg-card rounded-xl p-4 border border-border shadow-sm space-y-2" onClick={() => setSelectedItem(item)}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">{item.sku_item}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${estadoColors[item.estado_atual] || 'bg-muted text-muted-foreground'}`}>
                    {item.estado_atual.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground">{item.marca || '—'} {item.modelo || ''}</p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <Badge variant="secondary" className="capitalize text-[10px]">{item.categoria}</Badge>
                  <span>{format(new Date(item.created_at), 'dd/MM/yy', { locale: ptBR })}</span>
                </div>
                <div className="flex items-center justify-end gap-1 pt-1 border-t border-border">
                  <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setSelectedItem(item); }} className="h-7 w-7 p-0">
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setDeleteId(item.id); }} className="h-7 w-7 p-0 text-destructive hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-card rounded-xl overflow-hidden shadow-sm border border-border">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">SKU</th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Marca / Modelo</th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Categoria</th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Estado</th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Data</th>
                  <th className="text-center px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id} className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3 font-mono text-sm text-foreground">{item.sku_item}</td>
                    <td className="px-4 py-3 text-sm text-foreground">{item.marca || '—'} {item.modelo || ''}</td>
                    <td className="px-4 py-3"><Badge variant="secondary" className="capitalize">{item.categoria}</Badge></td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${estadoColors[item.estado_atual] || 'bg-muted text-muted-foreground'}`}>
                        {item.estado_atual.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {format(new Date(item.created_at), 'dd/MM/yy', { locale: ptBR })}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setSelectedItem(item)} className="h-7 w-7 p-0">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setDeleteId(item.id)} className="h-7 w-7 p-0 text-destructive hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Sheet open={!!selectedItem} onOpenChange={(open) => !open && setSelectedItem(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="font-display">Detalhes do Item</SheetTitle>
          </SheetHeader>
          {selectedItem && (
            <div className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-muted rounded-lg p-3"><span className="text-muted-foreground text-xs">SKU</span><p className="font-bold font-mono text-foreground">{selectedItem.sku_item}</p></div>
                <div className="bg-muted rounded-lg p-3"><span className="text-muted-foreground text-xs">Categoria</span><p className="font-bold text-foreground capitalize">{selectedItem.categoria}</p></div>
                <div className="bg-muted rounded-lg p-3"><span className="text-muted-foreground text-xs">Marca</span><p className="font-bold text-foreground">{selectedItem.marca || '—'}</p></div>
                <div className="bg-muted rounded-lg p-3"><span className="text-muted-foreground text-xs">Modelo</span><p className="font-bold text-foreground">{selectedItem.modelo || '—'}</p></div>
                <div className="bg-muted rounded-lg p-3"><span className="text-muted-foreground text-xs">Estado Atual</span><p className="font-bold capitalize">{selectedItem.estado_atual.replace(/_/g, ' ')}</p></div>
                <div className="bg-muted rounded-lg p-3"><span className="text-muted-foreground text-xs">Custo Aquisição</span><p className="font-bold text-foreground">{fmtBRL(selectedItem.custo_aquisicao)}</p></div>
                <div className="bg-muted rounded-lg p-3 col-span-2"><span className="text-muted-foreground text-xs">Data de Criação</span><p className="font-bold text-foreground">{format(new Date(selectedItem.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</p></div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Create Item Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Novo Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">SKU *</Label>
                <Input value={form.sku_item} onChange={(e) => setForm((f) => ({ ...f, sku_item: e.target.value }))} placeholder="ITM-001" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Categoria</Label>
                <Select value={form.categoria} onValueChange={(v) => setForm((f) => ({ ...f, categoria: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIAS.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label className="text-xs text-muted-foreground uppercase tracking-wider">Marca</Label><Input value={form.marca} onChange={(e) => setForm((f) => ({ ...f, marca: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label className="text-xs text-muted-foreground uppercase tracking-wider">Modelo</Label><Input value={form.modelo} onChange={(e) => setForm((f) => ({ ...f, modelo: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label className="text-xs text-muted-foreground uppercase tracking-wider">Estado Entrada</Label>
                <Select value={form.estado_entrada} onValueChange={(v) => setForm((f) => ({ ...f, estado_entrada: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{ESTADOS_ENTRADA.map((e) => <SelectItem key={e} value={e}>{e.replace(/_/g, ' ')}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label className="text-xs text-muted-foreground uppercase tracking-wider">Custo (R$)</Label><Input type="number" value={form.custo_aquisicao} onChange={(e) => setForm((f) => ({ ...f, custo_aquisicao: e.target.value }))} /></div>
            </div>
            <div className="space-y-1.5"><Label className="text-xs text-muted-foreground uppercase tracking-wider">Notas</Label><Textarea value={form.notas_triagem} onChange={(e) => setForm((f) => ({ ...f, notas_triagem: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={saving || !form.sku_item.trim()}>{saving ? 'Salvando...' : 'Cadastrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Lote Dialog */}
      <Dialog open={createLoteOpen} onOpenChange={setCreateLoteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Novo Lote</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Fornecedor</Label>
              <Input value={loteForm.fornecedor} onChange={(e) => setLoteForm((f) => ({ ...f, fornecedor: e.target.value }))} placeholder="Nome do fornecedor" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Qtd Total de Itens</Label>
                <Input type="number" value={loteForm.qtd} onChange={(e) => setLoteForm((f) => ({ ...f, qtd: e.target.value }))} placeholder="0" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Custo Total (R$)</Label>
                <Input type="number" step="0.01" value={loteForm.custo} onChange={(e) => setLoteForm((f) => ({ ...f, custo: e.target.value }))} placeholder="0,00" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Notas</Label>
              <Textarea value={loteForm.notas} onChange={(e) => setLoteForm((f) => ({ ...f, notas: e.target.value }))} placeholder="Observações sobre o lote..." rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateLoteOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateLote} disabled={savingLote}>{savingLote ? 'Salvando...' : 'Criar Lote'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
        title="Excluir Item"
        description="Tem certeza que deseja excluir este item?"
        onConfirm={handleDelete}
        confirmLabel={saving ? 'Excluindo...' : 'Excluir'}
        variant="destructive"
      />
    </div>
  );
}
