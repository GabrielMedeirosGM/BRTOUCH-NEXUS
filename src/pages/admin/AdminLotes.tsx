import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresaId } from '@/hooks/useEmpresaId';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { PackagePlus, Boxes, DollarSign, Search, Plus, Eye, Package } from 'lucide-react';

interface Lote {
  id: string;
  empresa_id: string;
  fornecedor: string | null;
  quantidade_total: number;
  custo_total: number;
  notas: string | null;
  created_at: string;
}

interface ItemLote {
  id: string;
  sku_item: string;
  marca: string | null;
  modelo: string | null;
  categoria: string;
  estado_entrada: string;
  estado_atual: string;
  custo_aquisicao: number;
}

export default function AdminLotes() {
  const empresaId = useEmpresaId();
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newFornecedor, setNewFornecedor] = useState('');
  const [newQtd, setNewQtd] = useState('');
  const [newCusto, setNewCusto] = useState('');
  const [newNotas, setNewNotas] = useState('');
  const [saving, setSaving] = useState(false);

  // Detail dialog
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedLote, setSelectedLote] = useState<Lote | null>(null);
  const [loteItens, setLoteItens] = useState<ItemLote[]>([]);
  const [loadingItens, setLoadingItens] = useState(false);

  const fetchLotes = async () => {
    if (!empresaId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('lotes')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false });

    if (!error && data) setLotes(data);
    setLoading(false);
  };

  useEffect(() => { fetchLotes(); }, [empresaId]);

  const filtered = lotes.filter((l) =>
    !search || (l.fornecedor || '').toLowerCase().includes(search.toLowerCase()) || l.id.includes(search)
  );

  const handleCreate = async () => {
    if (!empresaId) return;
    setSaving(true);
    const { error } = await supabase.from('lotes').insert({
      empresa_id: empresaId,
      fornecedor: newFornecedor || null,
      quantidade_total: parseInt(newQtd) || 0,
      custo_total: parseFloat(newCusto) || 0,
      notas: newNotas || null,
    });

    if (error) {
      toast.error('Erro: ' + error.message);
    } else {
      toast.success('Lote criado com sucesso');
      setCreateOpen(false);
      setNewFornecedor(''); setNewQtd(''); setNewCusto(''); setNewNotas('');
      fetchLotes();
    }
    setSaving(false);
  };

  const openDetail = async (lote: Lote) => {
    setSelectedLote(lote);
    setDetailOpen(true);
    setLoadingItens(true);
    const { data } = await supabase
      .from('itens')
      .select('id, sku_item, marca, modelo, categoria, estado_entrada, estado_atual, custo_aquisicao')
      .eq('lote_id', lote.id)
      .order('created_at', { ascending: false });

    setLoteItens((data as ItemLote[]) || []);
    setLoadingItens(false);
  };

  const kpis = {
    total: lotes.length,
    itensTotal: lotes.reduce((s, l) => s + l.quantidade_total, 0),
    custoTotal: lotes.reduce((s, l) => s + Number(l.custo_total), 0),
  };

  const fmtCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const ESTADO_COLORS: Record<string, string> = {
    em_triagem: 'bg-chart-4/15 text-chart-4',
    funcional: 'bg-chart-2/15 text-chart-2',
    em_reparo: 'bg-chart-3/15 text-chart-3',
    reparado: 'bg-primary/15 text-primary',
    sem_viabilidade: 'bg-destructive/15 text-destructive',
    desmontado: 'bg-muted text-muted-foreground',
  };

  return (
    <div className="p-4 md:p-6 space-y-6 overflow-x-hidden pb-24 md:pb-8">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Lotes de Entrada</h1>
          <p className="text-sm text-muted-foreground">Controle de lotes adquiridos e seus itens</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Novo Lote
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-4 text-center">
          <Boxes className="h-5 w-5 mx-auto text-primary mb-1" />
          <p className="text-2xl font-bold text-foreground">{kpis.total}</p>
          <p className="text-xs text-muted-foreground">Lotes</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <Package className="h-5 w-5 mx-auto text-chart-2 mb-1" />
          <p className="text-2xl font-bold text-foreground">{kpis.itensTotal}</p>
          <p className="text-xs text-muted-foreground">Itens</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <DollarSign className="h-5 w-5 mx-auto text-chart-3 mb-1" />
          <p className="text-2xl font-bold text-foreground">{fmtCurrency(kpis.custoTotal)}</p>
          <p className="text-xs text-muted-foreground">Investido</p>
        </CardContent></Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por fornecedor ou ID..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {/* List */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">Nenhum lote encontrado</div>
      ) : (
        <>
          {/* Desktop */}
          <div className="hidden md:block">
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead className="text-center">Qtd Itens</TableHead>
                    <TableHead className="text-right">Custo Total</TableHead>
                    <TableHead>Notas</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-sm">{format(new Date(l.created_at), 'dd/MM/yy', { locale: ptBR })}</TableCell>
                      <TableCell className="font-medium">{l.fornecedor || '—'}</TableCell>
                      <TableCell className="text-center">{l.quantidade_total}</TableCell>
                      <TableCell className="text-right font-mono">{fmtCurrency(Number(l.custo_total))}</TableCell>
                      <TableCell className="text-muted-foreground text-sm max-w-[200px] truncate">{l.notas || '—'}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => openDetail(l)}>
                          <Eye className="h-4 w-4 mr-1" /> Ver
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </div>

          {/* Mobile */}
          <div className="md:hidden space-y-3">
            {filtered.map((l) => (
              <Card key={l.id} className="cursor-pointer active:scale-[0.98] transition-transform" onClick={() => openDetail(l)}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-foreground">{l.fornecedor || 'Sem fornecedor'}</span>
                    <span className="text-xs text-muted-foreground">{format(new Date(l.created_at), 'dd/MM/yy')}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-muted-foreground">{l.quantidade_total} itens</span>
                    <span className="font-mono text-foreground">{fmtCurrency(Number(l.custo_total))}</span>
                  </div>
                  {l.notas && <p className="text-xs text-muted-foreground mt-1 truncate">{l.notas}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Lote</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Fornecedor</Label>
              <Input value={newFornecedor} onChange={(e) => setNewFornecedor(e.target.value)} placeholder="Nome do fornecedor" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Qtd Total de Itens</Label>
                <Input type="number" value={newQtd} onChange={(e) => setNewQtd(e.target.value)} placeholder="0" />
              </div>
              <div>
                <Label>Custo Total (R$)</Label>
                <Input type="number" step="0.01" value={newCusto} onChange={(e) => setNewCusto(e.target.value)} placeholder="0,00" />
              </div>
            </div>
            <div>
              <Label>Notas</Label>
              <Textarea value={newNotas} onChange={(e) => setNewNotas(e.target.value)} placeholder="Observações sobre o lote..." rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={saving}>{saving ? 'Salvando...' : 'Criar Lote'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalhes do Lote</DialogTitle>
          </DialogHeader>
          {selectedLote && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div><span className="text-muted-foreground">Fornecedor</span><p className="font-medium">{selectedLote.fornecedor || '—'}</p></div>
                <div><span className="text-muted-foreground">Data</span><p className="font-medium">{format(new Date(selectedLote.created_at), 'dd/MM/yyyy')}</p></div>
                <div><span className="text-muted-foreground">Qtd Itens</span><p className="font-medium">{selectedLote.quantidade_total}</p></div>
                <div><span className="text-muted-foreground">Custo Total</span><p className="font-medium font-mono">{fmtCurrency(Number(selectedLote.custo_total))}</p></div>
              </div>
              {selectedLote.notas && (
                <div className="text-sm"><span className="text-muted-foreground">Notas:</span> <span>{selectedLote.notas}</span></div>
              )}

              <div>
                <h3 className="font-semibold text-foreground mb-2">Itens vinculados ({loteItens.length})</h3>
                {loadingItens ? (
                  <p className="text-sm text-muted-foreground">Carregando itens...</p>
                ) : loteItens.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum item vinculado a este lote ainda.</p>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {loteItens.map((item) => (
                      <div key={item.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30">
                        <div>
                          <p className="text-sm font-medium text-foreground">{item.sku_item}</p>
                          <p className="text-xs text-muted-foreground">{item.marca} {item.modelo} • {item.categoria}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className={ESTADO_COLORS[item.estado_atual] || ''}>
                            {item.estado_atual.replace('_', ' ')}
                          </Badge>
                          <span className="text-xs font-mono text-muted-foreground">{fmtCurrency(Number(item.custo_aquisicao))}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
