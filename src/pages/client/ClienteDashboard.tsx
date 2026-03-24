import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShoppingBag, Package, Clock, User, Star, ArrowRight, ShoppingCart,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { fmtBRL } from '@/lib/supabase-helpers';

const statusColors: Record<string, string> = {
  pendente: 'bg-warning/10 text-warning',
  confirmado: 'bg-success/10 text-success',
  enviado: 'bg-primary/10 text-primary',
  entregue: 'bg-success/15 text-success',
  cancelado: 'bg-destructive/10 text-destructive',
};

const statusLabels: Record<string, string> = {
  pendente: 'Pendente',
  confirmado: 'Confirmado',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

const anim = (i: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06 },
});

export default function ClienteDashboard() {
  const { profile } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [destaques, setDestaques] = useState<any[]>([]);

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [pedRes, prodRes] = await Promise.all([
        supabase
          .from('pedidos')
          .select('*')
          .eq('cliente_id', profile.user_id)
          .order('created_at', { ascending: false })
          .limit(10),
        supabase
          .from('produtos')
          .select('id, nome, sku, preco, imagem_url, destaque, estoque(qtd_atual)')
          .eq('ativo', true)
          .eq('destaque', true)
          .limit(4),
      ]);
      setPedidos(pedRes.data || []);
      setDestaques(prodRes.data || []);
    } catch {
      toast({ title: 'Erro ao carregar dados', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [profile?.user_id]);

  useEffect(() => { loadData(); }, [loadData]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 space-y-6 max-w-3xl mx-auto">
        <Skeleton className="h-20 rounded-xl" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-60 rounded-xl" />
      </div>
    );
  }

  const totalPedidos = pedidos.length;
  const emAndamento = pedidos.filter(p => !['entregue', 'cancelado'].includes(p.status_pedido)).length;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-3xl mx-auto pb-24">
      {/* Profile card */}
      <motion.div {...anim(0)} className="bg-card rounded-xl p-5 shadow-sm flex items-center gap-4">
        <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="" className="h-full w-full rounded-full object-cover" />
          ) : (
            <User className="h-6 w-6 text-primary" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-display font-bold text-foreground truncate">
            Olá, {profile?.nome?.split(' ')[0] || 'Cliente'}!
          </h1>
          <p className="text-xs text-muted-foreground">{profile?.email}</p>
        </div>
      </motion.div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 gap-3">
        <motion.div {...anim(1)} className="bg-card rounded-xl p-4 border-l-4 border-l-primary shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <ShoppingBag className="h-4 w-4 text-primary" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Meus Pedidos</span>
          </div>
          <span className="text-2xl font-display font-bold text-foreground">{totalPedidos}</span>
        </motion.div>
        <motion.div {...anim(2)} className="bg-card rounded-xl p-4 border-l-4 border-l-warning shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="h-4 w-4 text-warning" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Em Andamento</span>
          </div>
          <span className="text-2xl font-display font-bold text-foreground">{emAndamento}</span>
        </motion.div>
      </div>

      {/* Recent orders */}
      <motion.section {...anim(3)} className="bg-card rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-display font-bold flex items-center gap-2">
            <span className="w-1.5 h-5 bg-primary rounded-full inline-block" />
            Últimos Pedidos
          </h2>
        </div>

        {pedidos.length === 0 ? (
          <div className="py-12 text-center">
            <ShoppingBag className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">Você ainda não fez nenhum pedido.</p>
            <Link to="/produtos">
              <Button variant="outline" size="sm" className="mt-4 gap-1.5">
                <ShoppingCart className="h-3.5 w-3.5" /> Ver Catálogo
              </Button>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {pedidos.slice(0, 5).map((ped) => {
              const cfg = statusColors[ped.status_pedido] || 'bg-muted text-muted-foreground';
              return (
                <div key={ped.id} className="flex items-center gap-3 px-4 py-3.5">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium text-foreground">{ped.numero_pedido}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${cfg}`}>
                        {statusLabels[ped.status_pedido] || ped.status_pedido}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {new Date(ped.created_at).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-foreground">{fmtBRL(Number(ped.total))}</span>
                </div>
              );
            })}
          </div>
        )}
      </motion.section>

      {/* Products highlight */}
      {destaques.length > 0 && (
        <motion.section {...anim(4)}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-display font-bold text-foreground flex items-center gap-2">
              <Star className="h-4 w-4 text-warning" /> Recomendados
            </h2>
            <Link to="/produtos" className="text-[10px] font-bold text-primary uppercase tracking-widest flex items-center gap-1">
              Ver Tudo <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {destaques.map((p) => {
              const est = Array.isArray(p.estoque) ? p.estoque[0] : p.estoque;
              const qtd = est?.qtd_atual ?? 0;
              return (
                <Link key={p.id} to={`/produto/${p.id}`} className="bg-card rounded-xl overflow-hidden shadow-sm group">
                  <div className="aspect-square bg-muted flex items-center justify-center overflow-hidden">
                    {p.imagem_url ? (
                      <img src={p.imagem_url} alt={p.nome} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <Package className="h-8 w-8 text-muted-foreground/20" />
                    )}
                  </div>
                  <div className="p-3">
                    <p className="text-xs font-medium text-foreground line-clamp-1">{p.nome}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-sm font-display font-bold text-foreground">{fmtBRL(Number(p.preco))}</span>
                      <span className={`text-[9px] font-bold ${qtd > 0 ? 'text-success' : 'text-destructive'}`}>
                        {qtd > 0 ? 'Disponível' : 'Esgotado'}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* Quick links */}
      <motion.div {...anim(5)} className="grid grid-cols-2 gap-3">
        <Link to="/produtos" className="bg-card rounded-xl p-4 border border-border hover:border-primary/50 transition-colors">
          <ShoppingCart className="h-5 w-5 text-primary mb-2" />
          <p className="text-sm font-bold text-foreground">Catálogo</p>
          <p className="text-[10px] text-muted-foreground">Ver todos os produtos</p>
        </Link>
        <Link to="/carrinho" className="bg-card rounded-xl p-4 border border-border hover:border-primary/50 transition-colors">
          <ShoppingBag className="h-5 w-5 text-primary mb-2" />
          <p className="text-sm font-bold text-foreground">Meu Carrinho</p>
          <p className="text-[10px] text-muted-foreground">Itens adicionados</p>
        </Link>
      </motion.div>
    </div>
  );
}
