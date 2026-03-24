import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Store, Package, Star, Search, Filter,
  TrendingUp, ShoppingBag, AlertTriangle, Eye,
  RefreshCw, Loader2,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { fmtBRL, toNumber } from '@/lib/supabase-helpers';
import { KPISkeleton, ListSkeleton } from '@/components/LoadingSkeleton';
import EmptyState from '@/components/EmptyState';

type ProdutoComEstoque = {
  id: string;
  nome: string;
  sku: string;
  preco: number;
  custo: number;
  custo_reparo: number;
  descricao: string | null;
  ativo: boolean;
  destaque: boolean;
  estado: string;
  imagem_url: string | null;
  score: number | null;
  recomendacao: string | null;
  categoria_nome: string;
  categoria_id: string | null;
  qtd_atual: number;
  qtd_reservada: number;
  qtd_minima: number;
};

export default function AdminEcommerce() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const empresaId = profile?.empresa_id;

  const [loading, setLoading] = useState(true);
  const [produtos, setProdutos] = useState<ProdutoComEstoque[]>([]);
  const [busca, setBusca] = useState('');
  const [catFiltro, setCatFiltro] = useState('todas');
  const [detalhe, setDetalhe] = useState<ProdutoComEstoque | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);

  const loadProdutos = useCallback(async () => {
    if (!empresaId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('produtos')
        .select(`*, estoque(qtd_atual, qtd_reservada, qtd_minima), categorias(id, nome)`)
        .eq('empresa_id', empresaId)
        .order('nome');
      if (error) throw error;

      const mapped: ProdutoComEstoque[] = (data || []).map((p) => {
        const est = Array.isArray(p.estoque) ? p.estoque[0] : p.estoque;
        return {
          id: p.id,
          nome: p.nome,
          sku: p.sku,
          preco: toNumber(p.preco),
          custo: toNumber(p.custo),
          custo_reparo: toNumber(p.custo_reparo),
          descricao: p.descricao,
          ativo: p.ativo,
          destaque: p.destaque,
          estado: p.estado,
          imagem_url: p.imagem_url,
          score: p.score == null ? null : toNumber(p.score, 0),
          recomendacao: p.recomendacao,
          categoria_nome: p.categorias?.nome || 'Sem categoria',
          categoria_id: p.categoria_id,
          qtd_atual: toNumber(est?.qtd_atual),
          qtd_reservada: toNumber(est?.qtd_reservada),
          qtd_minima: toNumber(est?.qtd_minima, 1),
        };
      });
      setProdutos(mapped);
    } catch (e: any) {
      toast({ title: 'Erro ao carregar catálogo', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [empresaId]);

  useEffect(() => { loadProdutos(); }, [loadProdutos]);

  const categorias = useMemo(() => [...new Set(produtos.map(p => p.categoria_nome))], [produtos]);

  const filtrados = useMemo(() => {
    return produtos.filter(p => {
      const matchBusca = p.nome.toLowerCase().includes(busca.toLowerCase()) || p.sku.toLowerCase().includes(busca.toLowerCase());
      const matchCat = catFiltro === 'todas' || p.categoria_nome === catFiltro;
      return matchBusca && matchCat;
    });
  }, [produtos, busca, catFiltro]);

  const ativos = useMemo(() => produtos.filter(p => p.ativo), [produtos]);
  const destaques = useMemo(() => produtos.filter(p => p.destaque), [produtos]);
  const semEstoque = useMemo(() => produtos.filter(p => (p.qtd_atual - p.qtd_reservada) <= 0), [produtos]);
  const receitaPotencial = useMemo(() =>
    ativos.reduce((s, p) => s + p.preco * Math.max(0, p.qtd_atual - p.qtd_reservada), 0),
  [ativos]);

  async function toggleAtivo(id: string, current: boolean) {
    setToggling(id);
    try {
      const { error } = await supabase.from('produtos').update({ ativo: !current }).eq('id', id);
      if (error) throw error;
      setProdutos(prev => prev.map(p => p.id === id ? { ...p, ativo: !current } : p));
      toast({ title: !current ? 'Produto ativado' : 'Produto desativado' });
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    } finally {
      setToggling(null);
    }
  }

  async function toggleDestaque(id: string, current: boolean) {
    setToggling(id);
    try {
      const { error } = await supabase.from('produtos').update({ destaque: !current }).eq('id', id);
      if (error) throw error;
      setProdutos(prev => prev.map(p => p.id === id ? { ...p, destaque: !current } : p));
      toast({ title: !current ? 'Adicionado aos destaques' : 'Removido dos destaques' });
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    } finally {
      setToggling(null);
    }
  }

  const kpis = [
    { label: 'Produtos Ativos', value: String(ativos.length), icon: Package, color: 'text-primary', bg: 'bg-primary/10' },
    { label: 'Destaques', value: String(destaques.length), icon: Star, color: 'text-warning', bg: 'bg-warning/10' },
    { label: 'Sem Estoque', value: String(semEstoque.length), icon: AlertTriangle, color: 'text-destructive', bg: 'bg-destructive/10' },
    { label: 'Receita Potencial', value: fmtBRL(receitaPotencial), icon: TrendingUp, color: 'text-success', bg: 'bg-success/10' },
  ];

  if (loading) {
    return <div className="p-4 md:p-6 lg:p-8 space-y-6"><KPISkeleton count={4} /><ListSkeleton rows={6} /></div>;
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto overflow-x-hidden pb-24 md:pb-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground flex items-center gap-3">
            <Store className="h-7 w-7 text-primary" /> E-commerce
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">Gestão do catálogo, destaques e vitrine online</p>
        </div>
        <Button variant="outline" size="sm" onClick={loadProdutos} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Atualizar
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k, i) => (
          <motion.div key={k.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="bg-card border border-border rounded-xl p-4 flex items-center gap-4 shadow-sm">
            <div className={`p-2.5 rounded-lg ${k.bg}`}>
              <k.icon className={`h-5 w-5 ${k.color}`} />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{k.label}</p>
              <p className="text-lg font-bold font-display text-foreground">{k.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="catalogo">
        <TabsList className="bg-muted/50 p-1">
          <TabsTrigger value="catalogo" className="gap-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm">
            <ShoppingBag className="h-4 w-4" /> Catálogo
          </TabsTrigger>
          <TabsTrigger value="destaques" className="gap-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm">
            <Star className="h-4 w-4" /> Destaques
          </TabsTrigger>
        </TabsList>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar por nome ou SKU..." value={busca} onChange={e => setBusca(e.target.value)} className="pl-9" />
          </div>
          <Select value={catFiltro} onValueChange={setCatFiltro}>
            <SelectTrigger className="w-[200px]">
              <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              {categorias.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <TabsContent value="catalogo">
          <CatalogoTable
            produtos={filtrados}
            onToggleStatus={toggleAtivo}
            onToggleDestaque={toggleDestaque}
            onDetalhe={setDetalhe}
            toggling={toggling}
          />
        </TabsContent>

        <TabsContent value="destaques">
          <CatalogoTable
            produtos={filtrados.filter(p => p.destaque)}
            onToggleStatus={toggleAtivo}
            onToggleDestaque={toggleDestaque}
            onDetalhe={setDetalhe}
            toggling={toggling}
          />
        </TabsContent>
      </Tabs>

      {/* Detail Dialog */}
      <Dialog open={!!detalhe} onOpenChange={() => setDetalhe(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{detalhe?.nome}</DialogTitle>
            <DialogDescription>SKU: {detalhe?.sku}</DialogDescription>
          </DialogHeader>
          {detalhe && (
            <div className="space-y-4 mt-2">
              {detalhe.descricao && <p className="text-sm text-muted-foreground">{detalhe.descricao}</p>}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Preço</span>
                  <p className="font-bold text-foreground">{fmtBRL(detalhe.preco)}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Custo</span>
                  <p className="font-bold text-foreground">{fmtBRL(detalhe.custo)}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Margem</span>
                  <p className="font-bold text-success">
                    {detalhe.preco > 0 ? (((detalhe.preco - detalhe.custo) / detalhe.preco) * 100).toFixed(1) : 0}%
                  </p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Disponível</span>
                  <p className="font-bold text-foreground">{detalhe.qtd_atual - detalhe.qtd_reservada} un</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Estado</span>
                  <p className="font-bold text-foreground capitalize">{detalhe.estado.replace('_', ' ')}</p>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <span className="text-muted-foreground text-xs">Score</span>
                  <p className="font-bold text-foreground">{detalhe.score ?? '—'}</p>
                </div>
              </div>
              {detalhe.recomendacao && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Recomendação:</span>
                  <Badge variant="outline" className="capitalize">{detalhe.recomendacao.replace('_', ' ')}</Badge>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Table Sub-component ── */
function CatalogoTable({
  produtos, onToggleStatus, onToggleDestaque, onDetalhe, toggling,
}: {
  produtos: ProdutoComEstoque[];
  onToggleStatus: (id: string, current: boolean) => void;
  onToggleDestaque: (id: string, current: boolean) => void;
  onDetalhe: (p: ProdutoComEstoque) => void;
  toggling: string | null;
}) {
  if (produtos.length === 0) {
    return <div className="mt-4"><EmptyState title="Nenhum produto encontrado" icon={Package} /></div>;
  }

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden mt-4 shadow-sm">
      {/* Mobile cards */}
      <div className="space-y-3 p-3 md:hidden">
        {produtos.map((p) => {
          const disp = p.qtd_atual - p.qtd_reservada;
          const isToggling = toggling === p.id;
          return (
            <div key={p.id} className={`bg-muted/50 rounded-lg p-3 space-y-2 ${isToggling ? 'opacity-50' : ''}`}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground truncate flex-1">{p.nome}</span>
                <button onClick={() => onToggleDestaque(p.id, p.destaque)} className="ml-2" disabled={isToggling}>
                  <Star className={`h-5 w-5 transition-colors ${p.destaque ? 'text-warning fill-warning' : 'text-muted-foreground'}`} />
                </button>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-muted-foreground">{p.sku}</span>
                <Badge variant="secondary" className="text-[10px]">{p.categoria_nome}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-foreground">{fmtBRL(p.preco)}</span>
                <Badge variant={disp > 0 ? 'default' : 'destructive'} className="text-[10px]">{disp} un</Badge>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-border">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground">Visível</span>
                  <Switch checked={p.ativo} onCheckedChange={() => onToggleStatus(p.id, p.ativo)} disabled={isToggling} />
                </div>
                <Button size="sm" variant="ghost" onClick={() => onDetalhe(p)} className="h-7 px-2 text-xs">
                  <Eye className="h-3.5 w-3.5 mr-1" /> Ver
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produto</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead className="text-right">Preço</TableHead>
              <TableHead className="text-center">Disponível</TableHead>
              <TableHead className="text-center">Destaque</TableHead>
              <TableHead className="text-center">Visível</TableHead>
              <TableHead className="text-center">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {produtos.map((p) => {
              const disp = p.qtd_atual - p.qtd_reservada;
              const isToggling = toggling === p.id;
              return (
                <TableRow key={p.id} className={isToggling ? 'opacity-50' : ''}>
                  <TableCell className="font-medium text-foreground">{p.nome}</TableCell>
                  <TableCell className="text-muted-foreground font-mono text-xs">{p.sku}</TableCell>
                  <TableCell><Badge variant="secondary">{p.categoria_nome}</Badge></TableCell>
                  <TableCell className="text-right font-medium">{fmtBRL(p.preco)}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={disp > 0 ? 'default' : 'destructive'}>{disp}</Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <button onClick={() => onToggleDestaque(p.id, p.destaque)} className="inline-flex" disabled={isToggling}>
                      <Star className={`h-5 w-5 transition-colors ${p.destaque ? 'text-warning fill-warning' : 'text-muted-foreground'}`} />
                    </button>
                  </TableCell>
                  <TableCell className="text-center">
                    <Switch checked={p.ativo} onCheckedChange={() => onToggleStatus(p.id, p.ativo)} disabled={isToggling} />
                  </TableCell>
                  <TableCell className="text-center">
                    <Button size="sm" variant="ghost" onClick={() => onDetalhe(p)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
