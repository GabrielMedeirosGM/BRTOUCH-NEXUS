import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingCart, ChevronLeft, Package, Shield, Truck, Minus, Plus, Layers, MapPin, Tag } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';

import { useCarrinho } from '@/contexts/CarrinhoContext';
import { useDemo, MOCK_PRODUTOS } from '@/contexts/DemoContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { fmtBRL } from '@/lib/supabase-helpers';

type LoteInfo = {
  fornecedor: string | null;
  quantidade_total: number;
  custo_total: number;
  notas: string | null;
};

type ProdutoDetalhe = {
  id: string;
  nome: string;
  sku: string;
  preco: number;
  custo: number;
  custo_reparo: number;
  descricao: string | null;
  estado: string;
  imagem_url: string | null;
  destaque: boolean;
  categoria_nome: string;
  qtd_atual: number;
  qtd_reservada: number;
  lote: LoteInfo | null;
};

export default function ClientProdutoDetalhe() {
  const { id } = useParams();
  const { addItem } = useCarrinho();
  const { demoMode } = useDemo();
  const { toast } = useToast();
  const [qtd, setQtd] = useState(1);
  const [produto, setProduto] = useState<ProdutoDetalhe | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    if (demoMode) {
      // Find by ID or fallback to first demo product (handles real ID → demo toggle)
      const mock = MOCK_PRODUTOS.find((p) => p.id === id) || MOCK_PRODUTOS[0];
      setProduto({
        id: mock.id,
        nome: mock.nome,
        sku: mock.sku,
        preco: mock.preco,
        custo: mock.custo,
        custo_reparo: mock.custo_reparo,
        descricao: mock.descricao,
        estado: mock.estado,
        imagem_url: mock.imagem_url,
        destaque: mock.destaque,
        categoria_nome: mock.categoria_nome,
        qtd_atual: mock.qtd_atual,
        qtd_reservada: mock.qtd_reservada,
        lote: {
          fornecedor: 'TechParts Distribuição',
          quantidade_total: 20,
          custo_total: mock.custo * 20 * 0.85,
          notas: 'Lote com garantia estendida do fornecedor',
        },
      });
      setLoading(false);
      return;
    }

    supabase
      .from('produtos')
      .select(`
        *,
        estoque(qtd_atual, qtd_reservada),
        categorias(nome),
        itens!fk_produtos_item(
          lotes!fk_itens_lote(
            fornecedor,
            quantidade_total,
            custo_total,
            notas
          )
        )
      `)
      .eq('id', id)
      .eq('ativo', true)
      .single()
      .then(({ data, error }) => {
        if (error || !data) {
          setProduto(null);
        } else {
          const est = Array.isArray(data.estoque) ? data.estoque[0] : data.estoque;
          
          // Extract lote info from item relationship
          let loteInfo: LoteInfo | null = null;
          const item = data.itens;
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            const lote = (item as any).lotes;
            if (lote && typeof lote === 'object' && !Array.isArray(lote)) {
              loteInfo = {
                fornecedor: lote.fornecedor,
                quantidade_total: lote.quantidade_total,
                custo_total: lote.custo_total,
                notas: lote.notas,
              };
            }
          }

          setProduto({
            id: data.id,
            nome: data.nome,
            sku: data.sku,
            preco: data.preco,
            custo: data.custo,
            custo_reparo: data.custo_reparo,
            descricao: data.descricao,
            estado: data.estado,
            imagem_url: data.imagem_url,
            destaque: data.destaque,
            categoria_nome: data.categorias?.nome ?? 'Sem categoria',
            qtd_atual: est?.qtd_atual ?? 0,
            qtd_reservada: est?.qtd_reservada ?? 0,
            lote: loteInfo,
          });
        }
        setLoading(false);
      });
  }, [id, demoMode]);

  if (loading) {
    return (
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl mx-auto">
        <div className="h-6 w-40 mb-6 rounded bg-muted animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-10">
          <div className="aspect-square rounded-2xl bg-muted animate-pulse" />
          <div className="space-y-4">
            <div className="h-8 w-3/4 rounded bg-muted animate-pulse" />
            <div className="h-20 w-full rounded bg-muted animate-pulse" />
            <div className="h-24 w-full rounded bg-muted animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!produto) {
    return (
      <div className="px-4 md:px-6 py-16 md:py-20 text-center max-w-7xl mx-auto">
        <h1 className="text-xl md:text-2xl font-display font-bold text-foreground">Produto não encontrado</h1>
        <Link to="/produtos" className="text-primary text-sm mt-4 inline-block hover:underline">← Voltar ao catálogo</Link>
      </div>
    );
  }

  const disp = produto.qtd_atual - produto.qtd_reservada;
  const lote = produto.lote;
  const precoUnitarioLote = lote && lote.quantidade_total > 0
    ? lote.custo_total / lote.quantidade_total
    : null;

  const handleAdd = () => {
    if (qtd > disp) return;
    addItem(
      {
        id: produto.id,
        nome: produto.nome,
        sku: produto.sku,
        preco: produto.preco,
        custo: produto.custo,
        categoria: produto.categoria_nome,
        custo_reparo: produto.custo_reparo,
        qtd_atual: produto.qtd_atual,
        qtd_reservada: produto.qtd_reservada,
        tempo_estoque_dias: 0,
        estado: produto.estado,
      },
      qtd,
    );
    toast({ title: 'Adicionado ao carrinho', description: `${qtd}x ${produto.nome}` });
  };

  return (
    <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl mx-auto">
      <Link to="/produtos" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4 md:mb-6">
        <ChevronLeft className="h-4 w-4" /> Voltar ao catálogo
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-10">
        {/* Image */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-card rounded-2xl aspect-square flex items-center justify-center overflow-hidden">
          {produto.imagem_url ? (
            <img src={produto.imagem_url} alt={produto.nome} className="w-full h-full object-cover" />
          ) : (
            <span className="text-6xl font-display font-bold text-muted-foreground/15">BRT</span>
          )}
        </motion.div>

        {/* Info */}
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
          <div>
            <span className="text-label text-muted-foreground">{produto.categoria_nome} · {produto.sku}</span>
            <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground mt-1 md:mt-2">{produto.nome}</h1>
            {produto.estado !== 'funcional' && (
              <span className="inline-flex mt-2 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-warning/10 text-warning uppercase">
                {produto.estado.replace('_', ' ')}
              </span>
            )}
          </div>

          {produto.descricao && (
            <p className="text-muted-foreground leading-relaxed">{produto.descricao}</p>
          )}

          {/* Price */}
          <div className="bg-muted/50 rounded-2xl p-5 space-y-3">
            <div className="flex items-end gap-3">
              <span className="text-3xl font-display font-bold text-foreground">{fmtBRL(produto.preco)}</span>
              <span className="text-sm text-muted-foreground mb-1">à vista (unidade)</span>
            </div>
            <p className="text-xs text-muted-foreground">
              ou 12x de {fmtBRL(produto.preco / 12)} sem juros
            </p>
          </div>

          {/* Lote Info */}
          {lote && (
            <div className="bg-primary/5 border border-primary/15 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" />
                <h3 className="font-display font-bold text-foreground text-sm uppercase tracking-wider">Informações do Lote</h3>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Qtd. do Lote</span>
                  <p className="text-lg font-display font-bold text-foreground">{lote.quantidade_total} un.</p>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Valor Total do Lote</span>
                  <p className="text-lg font-display font-bold text-foreground">{fmtBRL(lote.custo_total)}</p>
                </div>
                {precoUnitarioLote !== null && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Custo Unitário no Lote</span>
                    <p className="text-lg font-display font-bold text-primary">{fmtBRL(precoUnitarioLote)}</p>
                  </div>
                )}
                {lote.fornecedor && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Fornecedor</span>
                    <p className="text-sm font-medium text-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-muted-foreground" />
                      {lote.fornecedor}
                    </p>
                  </div>
                )}
              </div>

              {lote.notas && (
                <p className="text-xs text-muted-foreground border-t border-primary/10 pt-3 italic">
                  {lote.notas}
                </p>
              )}

              {precoUnitarioLote !== null && produto.preco > precoUnitarioLote && (
                <div className="flex items-center gap-2 bg-primary/10 rounded-lg px-3 py-2">
                  <Tag className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold text-primary">
                    Economia de {fmtBRL(produto.preco - precoUnitarioLote)} por unidade na compra em lote
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Stock */}
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-muted-foreground" />
            <span className={`text-sm font-medium ${disp > 5 ? 'text-success' : disp > 0 ? 'text-warning' : 'text-destructive'}`}>
              {disp > 0 ? `${disp} unidades disponíveis` : 'Produto esgotado'}
            </span>
          </div>

          {/* Qty + Add */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-muted rounded-xl px-1">
              <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setQtd(Math.max(1, qtd - 1))}>
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-8 text-center font-display font-bold text-foreground">{qtd}</span>
              <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setQtd(Math.min(disp, qtd + 1))}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <Button onClick={handleAdd} disabled={disp <= 0} className="flex-1 h-12 gap-2 text-sm font-bold uppercase tracking-wider">
              <ShoppingCart className="h-4 w-4" /> Adicionar ao Carrinho
            </Button>
          </div>

          {/* Trust badges */}
          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-border">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Shield className="h-4 w-4 text-primary" /> Garantia 12 meses
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Truck className="h-4 w-4 text-primary" /> Frete grátis acima de R$500
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
