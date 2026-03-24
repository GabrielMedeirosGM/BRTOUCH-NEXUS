import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingCart, Trash2, Minus, Plus, ArrowRight, ShoppingBag, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCarrinho } from '@/contexts/CarrinhoContext';
import { fmtBRL } from '@/lib/supabase-helpers';

export default function ClientCarrinho() {
  const { itens, updateQtd, removeItem, subtotal, totalItens } = useCarrinho();

  if (itens.length === 0) {
    return (
      <div className="px-4 md:px-6 py-16 md:py-20 text-center max-w-7xl mx-auto">
        <div className="h-16 w-16 md:h-20 md:w-20 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
          <ShoppingBag className="h-8 w-8 md:h-10 md:w-10 text-muted-foreground" />
        </div>
        <h1 className="text-xl md:text-2xl font-display font-bold text-foreground">Seu carrinho está vazio</h1>
        <p className="text-muted-foreground text-sm mt-2">Explore nosso catálogo e adicione produtos.</p>
        <Link to="/produtos">
          <Button className="mt-6 gap-2 h-11">
            <ShoppingCart className="h-4 w-4" /> Ver Produtos
          </Button>
        </Link>
      </div>
    );
  }

  const frete = subtotal >= 500 ? 0 : 49.90;

  return (
    <div className="px-4 md:px-6 py-6 md:py-8 max-w-5xl mx-auto">
      <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground mb-4 md:mb-6">Carrinho</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-8">
        {/* Items */}
        <div className="lg:col-span-2 space-y-2 md:space-y-3">
          {itens.map((item, i) => (
            <motion.div
              key={item.produto_id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="bg-card rounded-xl md:rounded-2xl p-3 md:p-4 flex items-center gap-3 md:gap-4"
            >
              <div className="h-12 w-12 md:h-16 md:w-16 rounded-lg md:rounded-xl bg-muted flex items-center justify-center shrink-0">
                <Package className="h-5 w-5 md:h-6 md:w-6 text-muted-foreground/30" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{item.nome}</p>
                <p className="text-[10px] md:text-xs text-muted-foreground">{item.sku}</p>
                <p className="text-xs font-display font-bold text-foreground mt-1 md:hidden">
                  {fmtBRL(item.preco_snapshot * item.quantidade)}
                </p>
              </div>
              <div className="flex items-center gap-1 bg-muted rounded-lg px-0.5">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateQtd(item.produto_id, item.quantidade - 1)}>
                  <Minus className="h-3 w-3" />
                </Button>
                <span className="w-6 text-center text-sm font-display font-bold">{item.quantidade}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateQtd(item.produto_id, item.quantidade + 1)}>
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
              <div className="text-right shrink-0 hidden md:block w-24">
                <p className="text-sm font-display font-bold text-foreground">{fmtBRL(item.preco_snapshot * item.quantidade)}</p>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0" onClick={() => removeItem(item.produto_id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </motion.div>
          ))}
        </div>

        {/* Summary */}
        <div className="lg:col-span-1">
          <div className="bg-card rounded-xl md:rounded-2xl p-4 md:p-5 sticky top-20 space-y-4">
            <h3 className="font-display font-bold text-foreground">Resumo</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal ({totalItens} itens)</span>
                <span className="text-foreground">{fmtBRL(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Frete</span>
                <span className={frete === 0 ? 'text-success font-semibold' : 'text-foreground'}>
                  {frete === 0 ? 'Grátis' : fmtBRL(frete)}
                </span>
              </div>
              {frete > 0 && (
                <p className="text-[10px] text-muted-foreground">
                  Frete grátis acima de {fmtBRL(500)}
                </p>
              )}
              <div className="border-t border-border pt-2 flex justify-between">
                <span className="font-semibold text-foreground">Total</span>
                <span className="font-display font-bold text-lg text-foreground">{fmtBRL(subtotal + frete)}</span>
              </div>
            </div>
            <Link to="/checkout">
              <Button className="w-full h-12 gap-2 text-sm font-bold uppercase tracking-wider mt-2">
                Finalizar Compra <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/produtos" className="block text-center text-xs text-primary hover:underline">
              Continuar comprando
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
