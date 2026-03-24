import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Loader2, CheckCircle, XCircle, Package, Cpu } from 'lucide-react';

type ItemEstoque = {
  id: string;
  tipo: 'produto' | 'peca';
  nome: string;
  sku: string;
  qtdAtual: number;
  qtdReservada: number;
  qtdDisponivel: number;
  qtdMinima: number;
  localEstoque?: string;
};

type ComprovanteDados = {
  nomeItem: string;
  skuItem: string;
  quantidade: number;
  motivo: string;
  osVinculada?: string;
  operadorNome: string;
  horario: string;
  estoqueRestante: number;
  retiradaId: string;
};

const MOTIVOS = [
  'Reparo de equipamento de cliente',
  'Manutenção preventiva',
  'Teste técnico',
  'Substituição em garantia',
  'Uso interno',
  'Demonstração para cliente',
  'Outro (especificar)',
];

export default function DashboardTotem() {
  const { profile } = useAuth();
  const empresaId = profile?.empresa_id;

  const [sessaoId, setSessaoId] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState<ItemEstoque[]>([]);
  const [buscando, setBuscando] = useState(false);
  const buscaRef = useRef<HTMLInputElement>(null);

  const [itemSelecionado, setItemSelecionado] = useState<ItemEstoque | null>(null);
  const [quantidade, setQuantidade] = useState(1);
  const [motivoSelecionado, setMotivoSelecionado] = useState('');
  const [motivoCustom, setMotivoCustom] = useState('');
  const [osVinculada, setOsVinculada] = useState('');
  const [confirmandoRetirada, setConfirmandoRetirada] = useState(false);

  const [comprovante, setComprovante] = useState<ComprovanteDados | null>(null);
  const [erro, setErro] = useState<{ msg: string; disponivel?: number; solicitado?: number } | null>(null);

  // Create session on mount
  useEffect(() => {
    if (!empresaId || !profile) return;
    (async () => {
      const { data } = await supabase
        .from('totem_sessoes')
        .insert({ empresa_id: empresaId, operador_id: profile.user_id, ativa: true })
        .select('id')
        .single();
      if (data) setSessaoId(data.id);
    })();

    return () => {
      // close session on unmount
      if (sessaoId) {
        supabase.from('totem_sessoes').update({ encerrada_em: new Date().toISOString(), ativa: false }).eq('id', sessaoId);
      }
    };
  }, [empresaId, profile?.user_id]);

  // Search
  useEffect(() => {
    if (!empresaId || !sessaoId || busca.trim().length < 2) {
      setResultados([]);
      return;
    }
    const timer = setTimeout(() => buscarItens(busca.trim()), 400);
    return () => clearTimeout(timer);
  }, [busca, empresaId, sessaoId]);

  async function buscarItens(termo: string) {
    if (!empresaId) return;
    setBuscando(true);
    try {
      const [produtosRes, pecasRes] = await Promise.all([
        supabase.from('produtos').select('id, nome, sku').eq('empresa_id', empresaId).eq('ativo', true).or(`nome.ilike.%${termo}%,sku.ilike.%${termo}%`).limit(5),
        supabase.from('estoque_pecas').select('id, nome, sku, qtd_atual, qtd_reservada, qtd_minima, local_armazem').eq('empresa_id', empresaId).or(`nome.ilike.%${termo}%,sku.ilike.%${termo}%`).limit(5),
      ]);

      const produtoIds = (produtosRes.data || []).map(p => p.id);
      let estoqueMap: Record<string, any> = {};
      if (produtoIds.length > 0) {
        const { data: estoqueData } = await supabase.from('estoque').select('produto_id, qtd_atual, qtd_reservada, qtd_minima, local_armazem').eq('empresa_id', empresaId).in('produto_id', produtoIds);
        estoqueData?.forEach(e => { estoqueMap[e.produto_id] = e; });
      }

      const produtos: ItemEstoque[] = (produtosRes.data || []).filter(p => estoqueMap[p.id]).map(p => {
        const e = estoqueMap[p.id];
        return { id: p.id, tipo: 'produto', nome: p.nome, sku: p.sku, qtdAtual: e.qtd_atual, qtdReservada: e.qtd_reservada, qtdDisponivel: e.qtd_atual - e.qtd_reservada, qtdMinima: e.qtd_minima, localEstoque: e.local_armazem || undefined };
      });

      const pecas: ItemEstoque[] = (pecasRes.data || []).map(p => ({
        id: p.id, tipo: 'peca' as const, nome: p.nome, sku: p.sku, qtdAtual: p.qtd_atual, qtdReservada: p.qtd_reservada, qtdDisponivel: p.qtd_atual - p.qtd_reservada, qtdMinima: p.qtd_minima, localEstoque: p.local_armazem || undefined,
      }));

      setResultados([...produtos, ...pecas]);
    } finally { setBuscando(false); }
  }

  async function confirmarRetirada() {
    if (!empresaId || !profile || !sessaoId || !itemSelecionado) return;

    const motivo = motivoSelecionado === 'Outro (especificar)' ? motivoCustom.trim() : motivoSelecionado;
    if (!motivo || quantidade <= 0) return;

    setConfirmandoRetirada(true);
    setErro(null);

    try {
      const funcao = itemSelecionado.tipo === 'produto' ? 'totem_retirar_produto' : 'totem_retirar_peca';
      const params = itemSelecionado.tipo === 'produto'
        ? { p_empresa_id: empresaId, p_operador_id: profile.user_id, p_sessao_id: sessaoId, p_produto_id: itemSelecionado.id, p_quantidade: quantidade, p_motivo: motivo, p_os_vinculada: osVinculada || null }
        : { p_empresa_id: empresaId, p_operador_id: profile.user_id, p_sessao_id: sessaoId, p_peca_id: itemSelecionado.id, p_quantidade: quantidade, p_motivo: motivo, p_os_vinculada: osVinculada || null };

      const { data, error } = await supabase.rpc(funcao as any, params as any);
      if (error) throw error;

      const resultado = data as any;
      if (!resultado.ok) {
        setErro({ msg: resultado.erro, disponivel: resultado.disponivel, solicitado: resultado.solicitado });
        return;
      }

      setComprovante({
        nomeItem: resultado.produto_nome || resultado.peca_nome,
        skuItem: resultado.sku,
        quantidade,
        motivo,
        osVinculada: osVinculada || undefined,
        operadorNome: profile.nome,
        horario: new Date(resultado.criado_em).toLocaleString('pt-BR'),
        estoqueRestante: resultado.estoque_restante,
        retiradaId: resultado.retirada_id,
      });

      setBusca('');
      setResultados([]);
      setItemSelecionado(null);
      setQuantidade(1);
      setMotivoSelecionado('');
      setMotivoCustom('');
      setOsVinculada('');
    } catch {
      setErro({ msg: 'Erro ao processar retirada.' });
    } finally {
      setConfirmandoRetirada(false);
    }
  }

  if (!sessaoId) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground text-sm">Iniciando sessão...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* COMPROVANTE */}
      {comprovante && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="pt-5 pb-5">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle className="h-5 w-5 text-primary" />
              <h3 className="font-display font-bold text-foreground">Retirada Confirmada</h3>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-muted-foreground text-xs">Item</span><p className="font-medium text-foreground">{comprovante.nomeItem}</p></div>
              <div><span className="text-muted-foreground text-xs">SKU</span><p className="font-medium text-foreground">{comprovante.skuItem}</p></div>
              <div><span className="text-muted-foreground text-xs">Quantidade</span><p className="font-bold text-primary">{comprovante.quantidade}</p></div>
              <div><span className="text-muted-foreground text-xs">Estoque restante</span><p className="font-medium text-foreground">{comprovante.estoqueRestante}</p></div>
              <div><span className="text-muted-foreground text-xs">Motivo</span><p className="font-medium text-foreground">{comprovante.motivo}</p></div>
              <div><span className="text-muted-foreground text-xs">Horário</span><p className="font-medium text-foreground">{comprovante.horario}</p></div>
            </div>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setComprovante(null)}>Nova retirada</Button>
          </CardContent>
        </Card>
      )}

      {/* ERRO */}
      {erro && (
        <Alert variant="destructive">
          <XCircle className="h-4 w-4" />
          <AlertDescription>
            {erro.msg}
            {erro.disponivel !== undefined && (
              <span className="block mt-1 text-xs">Disponível: {erro.disponivel} · Solicitado: {erro.solicitado}</span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* BUSCA */}
      {!comprovante && (
        <>
          <div>
            <label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Buscar produto ou peça</label>
            <div className="relative">
              <Input
                ref={buscaRef}
                value={busca}
                onChange={e => { setBusca(e.target.value); setItemSelecionado(null); setErro(null); }}
                placeholder="Ex: Impressora Térmica ou BRT-ITX-400..."
                className="h-12 text-base pr-12"
                autoFocus
              />
              {buscando && <Loader2 className="absolute right-4 top-3.5 h-5 w-5 animate-spin text-primary" />}
            </div>
          </div>

          {/* RESULTADOS */}
          {resultados.length > 0 && !itemSelecionado && (
            <div className="bg-card border border-border rounded-xl overflow-hidden divide-y divide-border">
              {resultados.map(item => (
                <button
                  key={`${item.tipo}-${item.id}`}
                  onClick={() => { setItemSelecionado(item); setQuantidade(1); setErro(null); }}
                  className="w-full flex items-center gap-4 px-5 py-4 hover:bg-muted/50 transition-colors text-left"
                >
                  <div className="flex-shrink-0">
                    {item.tipo === 'produto' ? <Package className="h-5 w-5 text-primary" /> : <Cpu className="h-5 w-5 text-accent-foreground" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{item.nome}</p>
                    <p className="text-xs text-muted-foreground">{item.sku}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <Badge variant={item.qtdDisponivel <= item.qtdMinima ? 'destructive' : 'secondary'} className="text-xs">
                      {item.qtdDisponivel} disp.
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* FORMULÁRIO DE RETIRADA */}
          {itemSelecionado && (
            <Card>
              <CardContent className="pt-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-foreground">{itemSelecionado.nome}</p>
                    <p className="text-xs text-muted-foreground">{itemSelecionado.sku} · {itemSelecionado.tipo === 'produto' ? 'Produto' : 'Peça'}</p>
                  </div>
                  <Badge variant="secondary">{itemSelecionado.qtdDisponivel} disponíveis</Badge>
                </div>

                <Separator />

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-muted-foreground text-xs uppercase tracking-wider mb-1 block">Quantidade</label>
                    <Input
                      type="number"
                      min={1}
                      max={itemSelecionado.qtdDisponivel}
                      value={quantidade}
                      onChange={e => setQuantidade(Math.max(1, parseInt(e.target.value) || 1))}
                      className="h-10"
                    />
                  </div>
                  <div>
                    <label className="text-muted-foreground text-xs uppercase tracking-wider mb-1 block">OS vinculada (opcional)</label>
                    <Input value={osVinculada} onChange={e => setOsVinculada(e.target.value)} placeholder="OS-0001" className="h-10" />
                  </div>
                </div>

                <div>
                  <label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Motivo</label>
                  <div className="flex flex-wrap gap-2">
                    {MOTIVOS.map(m => (
                      <button
                        key={m}
                        onClick={() => setMotivoSelecionado(m)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                          motivoSelecionado === m
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-card text-muted-foreground border-border hover:bg-muted'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  {motivoSelecionado === 'Outro (especificar)' && (
                    <Input value={motivoCustom} onChange={e => setMotivoCustom(e.target.value)} placeholder="Descreva o motivo..." className="mt-2 h-10" />
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <Button
                    onClick={confirmarRetirada}
                    disabled={confirmandoRetirada || !motivoSelecionado || (motivoSelecionado === 'Outro (especificar)' && !motivoCustom.trim())}
                    className="flex-1 h-11 font-bold gap-2"
                  >
                    {confirmandoRetirada ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Confirmar Retirada
                  </Button>
                  <Button variant="outline" onClick={() => { setItemSelecionado(null); setErro(null); }} className="h-11">
                    Cancelar
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
