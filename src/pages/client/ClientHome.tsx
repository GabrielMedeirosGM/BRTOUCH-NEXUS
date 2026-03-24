import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ShoppingCart, Cpu, CheckCircle, Zap, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCarrinho } from '@/contexts/CarrinhoContext';
import { useDemo, MOCK_PRODUTOS } from '@/contexts/DemoContext';
import { useToast } from '@/hooks/use-toast';
import { fetchProdutosAtivos, fmtBRL } from '@/lib/supabase-helpers';
import heroBanner from '@/assets/hero-banner.jpg';

type ProdutoComEstoque = Awaited<ReturnType<typeof fetchProdutosAtivos>>[number];

const metrics = [
  { value: '150+', label: 'CIDADES' },
  { value: '99.9%', label: 'UPTIME' },
  { value: '24/7', label: 'SUPORTE' },
  { value: '10k+', label: 'TERMINAIS' },
];

const features = [
  { icon: Cpu, title: 'Corte a Laser CNC', desc: 'Acabamento impecável em cada milímetro.' },
  { icon: CheckCircle, title: 'Certificação Industrial', desc: 'Componentes testados para operação contínua.' },
  { icon: Zap, title: 'Baixo Consumo', desc: 'Eletrônica otimizada para eficiência energética.' },
];

export default function ClientHome() {
  const { addItem } = useCarrinho();
  const { demoMode } = useDemo();
  const { toast } = useToast();
  const [destaques, setDestaques] = useState<ProdutoComEstoque[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (demoMode) {
      setDestaques((MOCK_PRODUTOS as any).filter((p: any) => p.destaque));
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchProdutosAtivos()
      .then((all) => setDestaques(all.filter((p) => p.destaque)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [demoMode]);

  const handleAdd = (p: ProdutoComEstoque) => {
    addItem({
      id: p.id, nome: p.nome, preco: p.preco, sku: p.sku,
      custo: 0, custo_reparo: 0,
      categoria: p.categoria_nome, qtd_atual: p.qtd_atual,
      qtd_reservada: p.qtd_reservada, tempo_estoque_dias: p.tempo_estoque_dias,
      estado: p.estado,
    } as any);
    toast({ title: 'Adicionado ao carrinho', description: `${p.nome} foi adicionado.` });
  };

  return (
    <div>
      {/* Hero — mobile-first */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroBanner} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/40" />
        </div>
        <div className="relative px-4 md:px-6 py-12 md:py-20 lg:py-28 max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <span className="text-label text-primary mb-3 block text-xs">PRECISÃO & EFICIÊNCIA</span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-7xl font-display font-bold text-foreground leading-tight max-w-2xl">
              Inovação em <span className="text-primary">Autoatendimento</span>
            </h1>
            <p className="mt-4 md:mt-6 text-muted-foreground max-w-lg text-sm md:text-base leading-relaxed">
              Tecnologia de ponta para otimizar a experiência do usuário. Hardware robusto com design minimalista.
            </p>
            <div className="mt-6 md:mt-8 flex flex-col sm:flex-row gap-3">
              <Link to="/produtos" className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-display font-semibold text-sm uppercase tracking-wider rounded-lg hover:bg-primary/90 transition-all">
                Ver Catálogo
              </Link>
              <Link to="#" className="inline-flex items-center justify-center gap-2 px-6 py-3 border border-border text-foreground font-display font-semibold text-sm uppercase tracking-wider rounded-lg hover:bg-muted transition-all">
                Falar com Consultor
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Metrics — mobile grid 2x2 */}
      <section className="border-y border-border py-6 md:py-10 px-4 md:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8">
          {metrics.map((m, i) => (
            <motion.div key={m.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.08 }} className="text-center">
              <div className="text-2xl md:text-3xl font-display font-bold text-foreground">{m.value}</div>
              <div className="text-[10px] md:text-label font-bold uppercase tracking-widest text-muted-foreground mt-1">{m.label}</div>
              <div className="mt-2 h-1 w-8 bg-primary/40 rounded-full mx-auto" />
            </motion.div>
          ))}
        </div>
      </section>

      {/* Bento Promos — stack on mobile */}
      <section className="px-4 md:px-6 py-10 md:py-16 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }} className="bg-primary/10 rounded-2xl p-6 md:p-8 flex flex-col justify-end min-h-[160px] md:min-h-[200px]">
            <span className="text-label text-primary mb-2 text-[10px]">OFERTA LIMITADA</span>
            <h3 className="text-xl md:text-2xl font-display font-bold text-foreground">Promoção da Semana</h3>
            <p className="text-xs md:text-sm text-muted-foreground mt-2 max-w-sm">Upgrade de memória e SSD incluso em toda a linha de Totens Slim.</p>
            <Link to="/produtos" className="mt-4 self-start px-4 py-2 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider rounded-md hover:bg-primary/90 transition-all">
              Aproveitar
            </Link>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4 }} className="bg-secondary/10 rounded-2xl p-6 md:p-8 flex flex-col justify-end min-h-[160px] md:min-h-[200px]">
            <span className="text-label text-muted-foreground mb-2 text-[10px]">DESTAQUE MENSAL</span>
            <h3 className="text-xl md:text-2xl font-display font-bold text-foreground">Monitores Touch 21"</h3>
            <p className="text-xs md:text-sm text-muted-foreground mt-2 max-w-sm">20% de desconto para compras em lote acima de 5 unidades.</p>
            <Link to="/produtos" className="mt-4 self-start px-4 py-2 border border-foreground text-foreground text-xs font-bold uppercase tracking-wider rounded-md hover:bg-foreground hover:text-background transition-all">
              Ver Detalhes
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Featured Products — responsive grid with real images */}
      <section className="px-4 md:px-6 pb-12 md:pb-20 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6 md:mb-8">
          <div>
            <span className="text-[10px] md:text-label font-bold uppercase tracking-widest text-muted-foreground">DESTAQUES</span>
            <h2 className="text-2xl md:text-3xl font-display font-bold text-foreground mt-1">Equipamentos em Destaque</h2>
          </div>
          <Link to="/produtos" className="text-label text-primary hover:text-primary/80 transition-colors flex items-center gap-1 text-xs">
            VER TUDO <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-60 md:h-80 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : destaques.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">Nenhum produto em destaque no momento.</p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
            {destaques.slice(0, 6).map((product, i) => {
              const disp = product.qtd_atual - product.qtd_reservada;
              return (
                <motion.div key={product.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.06 }} className="bg-card rounded-xl md:rounded-2xl overflow-hidden group">
                  <Link to={`/produto/${product.id}`}>
                    <div className="aspect-square md:aspect-[4/3] bg-muted flex items-center justify-center relative overflow-hidden">
                      {product.imagem_url ? (
                        <img src={product.imagem_url} alt={product.nome} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      ) : (
                        <span className="text-3xl md:text-4xl font-display font-bold text-muted-foreground/20">BRT</span>
                      )}
                      {product.destaque && (
                        <span className="absolute top-2 left-2 md:top-3 md:left-3 flex items-center gap-1 px-1.5 md:px-2 py-0.5 rounded-full text-[8px] md:text-[10px] font-semibold bg-primary text-primary-foreground">
                          <Star className="h-2.5 w-2.5 md:h-3 md:w-3" /> DESTAQUE
                        </span>
                      )}
                    </div>
                  </Link>
                  <div className="p-3 md:p-5">
                    <span className="text-[9px] md:text-label font-bold uppercase tracking-widest text-muted-foreground">{product.categoria_nome}</span>
                    <Link to={`/produto/${product.id}`}>
                      <h3 className="font-display font-bold text-foreground text-sm md:text-base mt-0.5 md:mt-1 hover:text-primary transition-colors line-clamp-1">{product.nome}</h3>
                    </Link>
                    <p className="text-[10px] md:text-xs text-muted-foreground mt-1 line-clamp-2 hidden sm:block">{product.descricao}</p>
                    <div className="mt-2 md:mt-4 flex items-center justify-between">
                      <div>
                        <span className="text-base md:text-xl font-display font-bold text-foreground">{fmtBRL(product.preco)}</span>
                        <span className="text-[9px] md:text-xs text-muted-foreground ml-1 md:ml-2 hidden sm:inline">
                          {disp > 3 ? `${disp} disp.` : disp > 0 ? `Últimas ${disp}!` : 'Esgotado'}
                        </span>
                      </div>
                      <Button
                        size="icon"
                        onClick={() => handleAdd(product)}
                        disabled={disp <= 0}
                        className="h-7 w-7 md:h-9 md:w-9 rounded-lg"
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
      </section>

      {/* Engineering — stack on mobile */}
      <section className="px-4 md:px-6 pb-12 md:pb-20 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center">
          <div className="bg-secondary/10 rounded-2xl md:rounded-3xl aspect-video flex items-center justify-center overflow-hidden">
            <img src={heroBanner} alt="Technical Design" className="w-full h-full object-cover opacity-60" />
          </div>
          <div>
            <h2 className="text-2xl md:text-3xl font-display font-bold text-foreground">Engenharia de Fidelidade Extrema</h2>
            <div className="mt-6 md:mt-8 space-y-4 md:space-y-6">
              {features.map((f) => (
                <div key={f.title} className="flex gap-3 md:gap-4">
                  <div className="h-9 w-9 md:h-10 md:w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <f.icon className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                  </div>
                  <div>
                    <h4 className="font-display font-semibold text-foreground text-sm md:text-base">{f.title}</h4>
                    <p className="text-xs md:text-sm text-muted-foreground mt-0.5">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
