import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Package, Cog, DollarSign, AlertTriangle, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { fetchProdutosAtivos, fetchPecas, fmtBRL, calcularScoreReal } from '@/lib/supabase-helpers';
import EntradaTriagem from '@/components/admin/EntradaTriagem';
import EstoqueTabelas from '@/components/admin/EstoqueTabelas';

type MainTab = 'estoque' | 'triagem';

const anim = (i: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.08 },
});

export default function AdminEstoque() {
  const [mainTab, setMainTab] = useState<MainTab>('estoque');
  const { profile } = useAuth();
  const { toast } = useToast();
  const empresaId = profile?.empresa_id;

  const [loading, setLoading] = useState(true);
  const [produtos, setProdutos] = useState<any[]>([]);
  const [pecas, setPecas] = useState<any[]>([]);

  const loadData = async () => {
    if (!empresaId) return;
    setLoading(true);
    try {
      const [prods, pcs] = await Promise.all([
        fetchProdutosAtivos(empresaId, true),
        fetchPecas(empresaId),
      ]);
      setProdutos(prods);
      setPecas(pcs);
    } catch {
      toast({ title: 'Erro ao carregar estoque', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [empresaId]);

  const kpis = useMemo(() => {
    const valorEstoque = produtos.reduce((s, p) => s + (p.qtd_atual || 0) * (Number(p.custo) || 0), 0);
    const totalProdutos = produtos.reduce((s, p) => s + p.qtd_atual, 0);
    const totalPecas = pecas.reduce((s, p) => s + p.qtd_atual, 0);
    const itensParados = produtos.filter((p) => p.tempo_estoque_dias > 30).length;
    const alertasEstoque = pecas.filter((p) => (p.qtd_atual - p.qtd_reservada) <= p.qtd_minima).length;

    return [
      { title: 'Valor em Estoque', value: fmtBRL(valorEstoque), icon: DollarSign, accent: 'border-l-primary' },
      { title: 'Produtos Prontos', value: String(totalProdutos), icon: Package, accent: 'border-l-success' },
      { title: 'Banco de Peças', value: String(totalPecas), icon: Cog, accent: 'border-l-primary-dark' },
      { title: 'Parados (>30d)', value: String(itensParados), icon: Clock, accent: 'border-l-warning' },
      { title: 'Alertas', value: String(alertasEstoque), icon: AlertTriangle, accent: 'border-l-destructive' },
    ];
  }, [produtos, pecas]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-[1440px] mx-auto">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 md:h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-64 md:h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-4 md:space-y-6 max-w-[1440px] mx-auto overflow-x-hidden pb-24 md:pb-8">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Gestão de Estoque</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Produtos, peças e triagem</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2 md:gap-3">
        {kpis.map((kpi, i) => (
          <motion.div key={kpi.title} {...anim(i)} className={`bg-card rounded-xl md:rounded-2xl p-3 md:p-4 border-l-4 ${kpi.accent}`}>
            <div className="flex items-center justify-between mb-1 md:mb-2">
              <span className="text-[9px] md:text-[10px] font-semibold uppercase tracking-widest text-muted-foreground line-clamp-1">{kpi.title}</span>
              <kpi.icon className="h-3.5 w-3.5 md:h-4 md:w-4 text-muted-foreground shrink-0" />
            </div>
            <span className="text-lg md:text-xl font-display font-bold text-foreground">{kpi.value}</span>
          </motion.div>
        ))}
      </div>

      <div className="flex items-center gap-1 bg-muted p-1 rounded-xl w-full sm:w-fit overflow-x-auto" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        {([
          { key: 'estoque' as MainTab, label: 'Estoque' },
          { key: 'triagem' as MainTab, label: 'Entrada & Triagem' },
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

      {mainTab === 'estoque'
        ? <EstoqueTabelas produtos={produtos} pecas={pecas} onRefresh={loadData} />
        : <EntradaTriagem />}
    </div>
  );
}
