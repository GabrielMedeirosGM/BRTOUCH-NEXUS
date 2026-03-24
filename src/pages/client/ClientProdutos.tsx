import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, ShoppingCart, Star, SlidersHorizontal, X, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useCarrinho } from '@/contexts/CarrinhoContext';
import { useDemo, MOCK_PRODUTOS } from '@/contexts/DemoContext';
import { useToast } from '@/hooks/use-toast';
import { fetchProdutosAtivos, fmtBRL } from '@/lib/supabase-helpers';

type ProdutoComEstoque = Awaited<ReturnType<typeof fetchProdutosAtivos>>[number];

export default function ClientProdutos() {
  const { addItem } = useCarrinho();
  const { demoMode } = useDemo();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const catFromUrl = searchParams.get('cat');

  const [search, setSearch] = useState('');
  const [categoriaFilter, setCategoriaFilter] = useState<string[]>(catFromUrl ? [catFromUrl] : []);
  const [sortBy, setSortBy] = useState('relevancia');
  const [produtos, setProdutos] = useState<ProdutoComEstoque[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    if (demoMode) {
      setProdutos(MOCK_PRODUTOS as any);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchProdutosAtivos()
      .then(setProdutos)
      .catch(() => toast({ title: 'Erro', description: 'Falha ao carregar produtos', variant: 'destructive' }))
      .finally(() => setLoading(false));
  }, [demoMode]);

  // Apply URL category filter
  useEffect(() => {
    if (catFromUrl) setCategoriaFilter([catFromUrl]);
  }, [catFromUrl]);

  const categorias = [...new Set(produtos.map((p) => p.categoria_nome))];

  const filtered = useMemo(() => {
    let items = [...produtos];
    if (search) {
      const q = search.toLowerCase();
      items = items.filter((p) => p.nome.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
    }
    if (categoriaFilter.length > 0) {
      items = items.filter((p) => categoriaFilter.includes(p.categoria_nome));
    }
    if (sortBy === 'preco_asc') items.sort((a, b) => a.preco - b.preco);
    else if (sortBy === 'preco_desc') items.sort((a, b) => b.preco - a.preco);
    else if (sortBy === 'nome') items.sort((a, b) => a.nome.localeCompare(b.nome));
    else items.sort((a, b) => (b.destaque ? 1 : 0) - (a.destaque ? 1 : 0));
    return items;
  }, [search, categoriaFilter, sortBy, produtos]);

  const toggleCategoria = (cat: string) => {
    setCategoriaFilter((prev) => prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]);
  };

  const handleAdd = (p: ProdutoComEstoque) => {
    addItem({
      id: p.id, nome: p.nome, preco: p.preco, sku: p.sku,
      custo: 0, custo_reparo: 0,
      categoria: p.categoria_nome, qtd_atual: p.qtd_atual,
      qtd_reservada: p.qtd_reservada, tempo_estoque_dias: p.tempo_estoque_dias,
      estado: p.estado,
    } as any);
    toast({ title: 'Adicionado', description: p.nome });
  };

  const FilterPanel = () => (
    <div className="space-y-6">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar..." className="pl-9" />
      </div>
      <div>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Categorias</h3>
        <div className="space-y-2.5">
          {categorias.map((cat) => (
            <label key={cat} className="flex items-center gap-2.5 cursor-pointer py-0.5">
              <Checkbox checked={categoriaFilter.includes(cat)} onCheckedChange={() => toggleCategoria(cat)} />
              <span className="text-sm text-foreground">{cat}</span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Ordenar</h3>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="relevancia">Relevância</SelectItem>
            <SelectItem value="preco_asc">Menor preço</SelectItem>
            <SelectItem value="preco_desc">Maior preço</SelectItem>
            <SelectItem value="nome">Nome A-Z</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {categoriaFilter.length > 0 && (
        <Button variant="ghost" size="sm" onClick={() => setCategoriaFilter([])} className="text-xs w-full">
          Limpar filtros
        </Button>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl mx-auto">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-4 w-32 mb-6" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-5 md:mb-8">
        <span className="text-label text-muted-foreground text-[10px]">CATÁLOGO</span>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground mt-0.5">Nossos Produtos</h1>
        <p className="text-muted-foreground text-sm mt-1">{filtered.length} produtos encontrados</p>
      </div>

      {/* Mobile: search + filter button */}
      <div className="flex items-center gap-2 mb-4 lg:hidden">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar produto..." className="pl-9 h-11" />
        </div>
        <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="h-11 w-11 shrink-0 relative">
              <SlidersHorizontal className="h-4 w-4" />
              {categoriaFilter.length > 0 && (
                <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center">
                  {categoriaFilter.length}
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl max-h-[70vh]">
            <SheetHeader>
              <SheetTitle className="font-display">Filtros</SheetTitle>
            </SheetHeader>
            <div className="mt-4 pb-6">
              <FilterPanel />
              <Button onClick={() => setFiltersOpen(false)} className="w-full mt-6 h-12">
                Ver {filtered.length} resultados
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Active filter chips on mobile */}
      {categoriaFilter.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4 lg:hidden">
          {categoriaFilter.map(cat => (
            <button
              key={cat}
              onClick={() => toggleCategoria(cat)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium"
            >
              {cat} <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-8 items-start">
        {/* Desktop sidebar */}
        <aside className="w-[220px] shrink-0 space-y-6 hidden lg:block sticky top-20">
          <FilterPanel />
        </aside>

        {/* Products grid */}
        <div className="flex-1 min-w-0">
          {/* Desktop sort */}
          <div className="hidden lg:flex items-center justify-end mb-4">
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-[180px] h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="relevancia">Relevância</SelectItem>
                <SelectItem value="preco_asc">Menor preço</SelectItem>
                <SelectItem value="preco_desc">Maior preço</SelectItem>
                <SelectItem value="nome">Nome A-Z</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-muted-foreground">Nenhum produto encontrado.</p>
              <Button variant="ghost" className="mt-2" onClick={() => { setSearch(''); setCategoriaFilter([]); }}>
                Limpar filtros
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-5">
              {filtered.map((product, i) => {
                const disp = product.qtd_atual - product.qtd_reservada;
                return (
                  <motion.div key={product.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="bg-card rounded-xl md:rounded-2xl overflow-hidden group">
                    <Link to={`/produto/${product.id}`}>
                      <div className="aspect-square md:aspect-[4/3] bg-muted flex items-center justify-center relative overflow-hidden">
                        {product.imagem_url ? (
                          <img src={product.imagem_url} alt={product.nome} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <span className="text-2xl md:text-3xl font-display font-bold text-muted-foreground/20">BRT</span>
                        )}
                        {product.destaque && (
                          <span className="absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8px] md:text-[10px] font-semibold bg-primary text-primary-foreground">
                            <Star className="h-2.5 w-2.5" /> DESTAQUE
                          </span>
                        )}
                        {product.estado !== 'funcional' && (
                          <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full text-[8px] font-semibold bg-warning/10 text-warning uppercase">{product.estado.replace('_', ' ')}</span>
                        )}
                      </div>
                    </Link>
                    <div className="p-3 md:p-4">
                      <span className="text-[9px] md:text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{product.categoria_nome}</span>
                      <Link to={`/produto/${product.id}`}>
                        <h3 className="font-display font-bold text-foreground text-xs md:text-sm mt-0.5 hover:text-primary transition-colors line-clamp-2">{product.nome}</h3>
                      </Link>
                      <div className="mt-2 md:mt-3 flex items-center justify-between">
                        <div>
                          <span className="text-sm md:text-lg font-display font-bold text-foreground">{fmtBRL(product.preco)}</span>
                          <p className="text-[9px] md:text-[10px] text-muted-foreground">
                            {disp > 3 ? `${disp} disp.` : disp > 0 ? `Últimas ${disp}!` : 'Esgotado'}
                          </p>
                        </div>
                        <Button
                          size="icon"
                          onClick={(e) => { e.preventDefault(); handleAdd(product); }}
                          disabled={disp <= 0}
                          className="h-8 w-8 md:h-9 md:w-9 rounded-lg"
                        >
                          <ShoppingCart className="h-3.5 w-3.5 md:h-4 md:w-4" />
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
