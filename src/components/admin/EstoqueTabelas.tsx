import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Package, Cog, Search, Plus, AlertTriangle, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { getRecomendacaoConfig } from '@/lib/decisionEngine';
import { calcularScoreReal, fmtBRL, criarMovimentacao } from '@/lib/supabase-helpers';
import EmptyState from '@/components/EmptyState';

type StockTab = 'produtos' | 'pecas';

interface Props {
  produtos: any[];
  pecas: any[];
  onRefresh?: () => void;
}

export default function EstoqueTabelas({ produtos, pecas, onRefresh }: Props) {
  const { toast } = useToast();
  const { profile } = useAuth();
  const empresaId = profile?.empresa_id;

  const [tab, setTab] = useState<StockTab>('produtos');
  const [search, setSearch] = useState('');
  const [categoriaFilter, setCategoriaFilter] = useState('all');
  const [saving, setSaving] = useState(false);

  // Movement modal
  const [movModal, setMovModal] = useState<{ open: boolean; tipo: string; nome: string; disponivel: number; entidadeId: string; entidadeTipo: string }>({
    open: false, tipo: '', nome: '', disponivel: 0, entidadeId: '', entidadeTipo: 'produto',
  });
  const [movQtd, setMovQtd] = useState('');
  const [movMotivo, setMovMotivo] = useState('');

  // New product drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newProd, setNewProd] = useState({ nome: '', sku: '', preco: '', custo: '', qtd: '', estado: 'funcional', categoriaId: '' });

  // Filter
  const categorias = [...new Set(produtos.map((p: any) => p.categoria_nome || 'Sem categoria'))];
  const filtered = tab === 'produtos'
    ? produtos.filter(p => {
        const ms = p.nome.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase());
        const mc = categoriaFilter === 'all' || (p.categoria_nome || 'Sem categoria') === categoriaFilter;
        return ms && mc;
      })
    : pecas.filter(p => {
        const ms = p.nome.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase());
        return ms;
      });

  const openMovModal = (tipo: string, nome: string, disponivel: number, id: string, entTipo: string) => {
    setMovModal({ open: true, tipo, nome, disponivel, entidadeId: id, entidadeTipo: entTipo });
    setMovQtd(''); setMovMotivo('');
  };

  const handleMovimentacao = async () => {
    if (!empresaId || !movMotivo.trim()) return;
    const qtd = parseInt(movQtd) || 0;
    if (qtd <= 0) return;
    setSaving(true);

    try {
      if (movModal.entidadeTipo === 'produto') {
        const prod = produtos.find(p => p.id === movModal.entidadeId);
        if (!prod) throw new Error('Produto não encontrado');
        if (movModal.tipo === 'ajuste') {
          // Get current estoque record
          const { data: est } = await supabase.from('estoque').select('id, qtd_atual').eq('produto_id', movModal.entidadeId).single();
          if (est) {
            await supabase.from('estoque').update({ qtd_atual: est.qtd_atual + qtd }).eq('id', est.id);
          }
          await criarMovimentacao({
            empresa_id: empresaId, entidade_tipo: 'produto', entidade_id: movModal.entidadeId,
            tipo: 'ajuste', quantidade: qtd, motivo: movMotivo, referencia_tipo: 'ajuste', usuario_id: profile?.user_id,
          });
        }
      } else {
        // Peça
        const peca = pecas.find(p => p.id === movModal.entidadeId);
        if (!peca) throw new Error('Peça não encontrada');
        if (movModal.tipo === 'ajuste') {
          await supabase.from('estoque_pecas').update({ qtd_atual: peca.qtd_atual + qtd }).eq('id', peca.id);
          await criarMovimentacao({
            empresa_id: empresaId, entidade_tipo: 'peca', entidade_id: movModal.entidadeId,
            tipo: 'ajuste', quantidade: qtd, motivo: movMotivo, referencia_tipo: 'ajuste', usuario_id: profile?.user_id,
          });
        }
      }
      toast({ title: 'Movimentação registrada' });
      setMovModal(m => ({ ...m, open: false }));
      onRefresh?.();
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    }
    setSaving(false);
  };

  // Create product
  const handleCreateProduct = async () => {
    if (!newProd.nome || !newProd.sku || !newProd.preco || !empresaId) return;
    setSaving(true);
    const { data: prod, error } = await supabase.from('produtos').insert({
      empresa_id: empresaId,
      nome: newProd.nome,
      sku: newProd.sku,
      preco: parseFloat(newProd.preco) || 0,
      custo: parseFloat(newProd.custo) || 0,
      estado: newProd.estado as any,
      categoria_id: newProd.categoriaId || null,
    }).select('id').single();

    if (error) { toast({ title: 'Erro ao criar produto', description: error.message, variant: 'destructive' }); setSaving(false); return; }

    // Create estoque record
    if (prod) {
      const qtdInicial = parseInt(newProd.qtd) || 0;
      await supabase.from('estoque').insert({
        empresa_id: empresaId,
        produto_id: prod.id,
        qtd_atual: qtdInicial,
      });
      if (qtdInicial > 0) {
        await criarMovimentacao({
          empresa_id: empresaId, entidade_tipo: 'produto', entidade_id: prod.id,
          tipo: 'entrada', quantidade: qtdInicial, motivo: 'Estoque inicial',
          referencia_tipo: 'ajuste', usuario_id: profile?.user_id,
        });
      }
    }

    toast({ title: 'Produto criado' });
    setNewProd({ nome: '', sku: '', preco: '', custo: '', qtd: '', estado: 'funcional', categoriaId: '' });
    setDrawerOpen(false);
    onRefresh?.();
    setSaving(false);
  };

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex items-center gap-1 bg-muted p-1 rounded-xl w-full sm:w-fit overflow-x-auto" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        {([
          { key: 'produtos' as StockTab, label: 'Produtos Prontos', icon: Package },
          { key: 'pecas' as StockTab, label: 'Banco de Peças', icon: Cog },
        ]).map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => { setTab(key); setCategoriaFilter('all'); setSearch(''); }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              tab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}>
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nome ou SKU..." className="pl-9 h-11" />
        </div>
        {tab === 'produtos' && (
          <Select value={categoriaFilter} onValueChange={setCategoriaFilter}>
            <SelectTrigger className="w-[180px] h-11"><SelectValue placeholder="Categoria" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {categorias.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {tab === 'produtos' && (
          <Button onClick={() => setDrawerOpen(true)} className="gap-2 ml-auto h-11">
            <Plus className="h-4 w-4" /> Adicionar Produto
          </Button>
        )}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState icon={tab === 'produtos' ? Package : Cog} title={`Nenhum ${tab === 'produtos' ? 'produto' : 'peça'} encontrado`} description="Ajuste a busca ou adicione novos itens." />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {tab === 'produtos' ? filtered.map((p: any) => {
              const disp = p.qtd_atual - p.qtd_reservada;
              const { score, recomendacao } = calcularScoreReal(p.preco, p.custo, p.custo_reparo, p.tempo_estoque_dias);
              const cfg = getRecomendacaoConfig(recomendacao);
              return (
                <div key={p.id} className="bg-card rounded-xl p-4 border border-border shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground truncate flex-1">{p.nome}</span>
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${cfg.bgColor} ${cfg.color} ml-2`}>{score}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-muted-foreground">{p.sku}</span>
                    <span className={`font-bold ${disp <= 0 ? 'text-destructive' : disp <= (p.qtd_minima || 1) ? 'text-warning' : 'text-foreground'}`}>
                      {disp} disponíveis
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-border">
                    <span className="text-xs text-muted-foreground">{p.tempo_estoque_dias}d em estoque</span>
                    <Button size="sm" variant="ghost" onClick={() => openMovModal('ajuste', p.nome, p.qtd_atual, p.id, 'produto')} className="text-xs h-7 px-2">
                      Ajustar
                    </Button>
                  </div>
                </div>
              );
            }) : filtered.map((pc: any) => {
              const disp = pc.qtd_atual - pc.qtd_reservada;
              const isBaixo = disp <= pc.qtd_minima;
              const isZero = disp <= 0;
              return (
                <div key={pc.id} className="bg-card rounded-xl p-4 border border-border shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground truncate flex-1">{pc.nome}</span>
                    {isZero ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-destructive/10 text-destructive ml-2"><AlertTriangle className="h-3 w-3" /> Esgotado</span>
                    ) : isBaixo ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning/10 text-warning ml-2"><AlertTriangle className="h-3 w-3" /> Baixo</span>
                    ) : (
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-success/10 text-success ml-2">OK</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-muted-foreground">{pc.sku}</span>
                    <span className={`font-bold ${isZero ? 'text-destructive' : isBaixo ? 'text-warning' : 'text-foreground'}`}>{disp} disponíveis</span>
                  </div>
                  <div className="flex items-center justify-end pt-1 border-t border-border">
                    <Button size="sm" variant="ghost" onClick={() => openMovModal('ajuste', pc.nome, pc.qtd_atual, pc.id, 'peca')} className="text-xs h-7 px-2">
                      Ajustar
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-card rounded-xl overflow-hidden border border-border">
            <div className="overflow-x-auto">
              {tab === 'produtos' ? (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Produto</th>
                      <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">SKU</th>
                      <th className="text-right px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Disp.</th>
                      <th className="text-right px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Dias</th>
                      <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Score</th>
                      <th className="text-center px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((p: any) => {
                      const disp = p.qtd_atual - p.qtd_reservada;
                      const { score, recomendacao } = calcularScoreReal(p.preco, p.custo, p.custo_reparo, p.tempo_estoque_dias);
                      const cfg = getRecomendacaoConfig(recomendacao);
                      return (
                        <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="text-sm font-medium text-foreground">{p.nome}</div>
                          </td>
                          <td className="px-4 py-3 text-sm text-muted-foreground font-mono">{p.sku}</td>
                          <td className="px-4 py-3 text-right">
                            <span className={`text-sm font-bold ${disp <= 0 ? 'text-destructive' : disp <= (p.qtd_minima || 1) ? 'text-warning' : 'text-foreground'}`}>{disp}</span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className={`text-sm ${p.tempo_estoque_dias > 30 ? 'text-destructive font-bold' : 'text-muted-foreground'}`}>{p.tempo_estoque_dias}d</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${cfg.bgColor} ${cfg.color}`}>{score} · {cfg.label}</span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Button size="sm" variant="ghost" onClick={() => openMovModal('ajuste', p.nome, p.qtd_atual, p.id, 'produto')} className="text-xs h-8 px-2">
                              Ajustar
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Peça</th>
                      <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">SKU</th>
                      <th className="text-right px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Disp.</th>
                      <th className="text-right px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Mín.</th>
                      <th className="text-center px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Status</th>
                      <th className="text-center px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((pc: any) => {
                      const disp = pc.qtd_atual - pc.qtd_reservada;
                      const isBaixo = disp <= pc.qtd_minima;
                      const isZero = disp <= 0;
                      return (
                        <tr key={pc.id} className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="text-sm font-medium text-foreground">{pc.nome}</div>
                          </td>
                          <td className="px-4 py-3 text-sm text-muted-foreground font-mono">{pc.sku}</td>
                          <td className="px-4 py-3 text-right">
                            <span className={`text-sm font-bold ${isZero ? 'text-destructive' : isBaixo ? 'text-warning' : 'text-foreground'}`}>{disp}</span>
                          </td>
                          <td className="px-4 py-3 text-sm text-muted-foreground text-right">{pc.qtd_minima}</td>
                          <td className="px-4 py-3 text-center">
                            {isZero ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-destructive/10 text-destructive">
                                <AlertTriangle className="h-3 w-3" /> Sem estoque
                              </span>
                            ) : isBaixo ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-warning/10 text-warning">
                                <AlertTriangle className="h-3 w-3" /> Baixo
                              </span>
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-success/10 text-success">OK</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Button size="sm" variant="ghost" onClick={() => openMovModal('ajuste', pc.nome, pc.qtd_atual, pc.id, 'peca')} className="text-xs h-8 px-2">
                              Ajustar
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
      {/* Movement Modal */}
      <Dialog open={movModal.open} onOpenChange={o => setMovModal(m => ({ ...m, open: o }))}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Ajustar Quantidade</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{movModal.nome}</span>
            </p>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Quantidade (+ para entrada, - para saída)</Label>
              <Input type="number" value={movQtd} onChange={e => setMovQtd(e.target.value)} placeholder="Ex: 5 ou -2" className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Motivo (obrigatório)</Label>
              <Textarea value={movMotivo} onChange={e => setMovMotivo(e.target.value)} placeholder="Informe o motivo da movimentação..." className="min-h-[60px]" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMovModal(m => ({ ...m, open: false }))}>Cancelar</Button>
            <Button onClick={handleMovimentacao} disabled={!movMotivo.trim() || !movQtd || saving}>Confirmar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Product Drawer */}
      <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Novo Produto</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Nome do Produto</Label>
              <Input value={newProd.nome} onChange={e => setNewProd(p => ({ ...p, nome: e.target.value }))} placeholder="Ex: Monitor Touch 15&quot;" className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">SKU</Label>
              <Input value={newProd.sku} onChange={e => setNewProd(p => ({ ...p, sku: e.target.value }))} placeholder="MON-001" className="h-11" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Preço (R$)</Label>
                <Input type="number" value={newProd.preco} onChange={e => setNewProd(p => ({ ...p, preco: e.target.value }))} className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Custo (R$)</Label>
                <Input type="number" value={newProd.custo} onChange={e => setNewProd(p => ({ ...p, custo: e.target.value }))} className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Qtd Inicial</Label>
                <Input type="number" value={newProd.qtd} onChange={e => setNewProd(p => ({ ...p, qtd: e.target.value }))} className="h-11" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Estado</Label>
              <Select value={newProd.estado} onValueChange={v => setNewProd(p => ({ ...p, estado: v }))}>
                <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="funcional">Funcional</SelectItem>
                  <SelectItem value="reparado">Reparado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateProduct} disabled={!newProd.nome || !newProd.sku || !newProd.preco || saving}>
              <Plus className="h-4 w-4 mr-1" /> Cadastrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
