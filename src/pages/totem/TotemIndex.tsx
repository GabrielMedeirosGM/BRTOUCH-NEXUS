import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { LogOut, Loader2 } from 'lucide-react';
import logo from '@/assets/logo-brtouch.jpg';

// ─── TIPOS ───────────────────────────────────────────────────────────────────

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

type SessaoTotem = {
  id: string;
  operadorId: string;
  operadorNome: string;
  operadorEmail: string;
  operadorTipo: string;
  empresaId: string;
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

type Retirada = {
  id: string;
  nomeItem: string;
  skuItem: string;
  quantidade: number;
  motivo: string;
  criadoEm: string;
  status: 'confirmada' | 'bloqueada';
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

export default function TotemIndex() {
  const [sessao, setSessao] = useState<SessaoTotem | null>(null);
  const [loginForm, setLoginForm] = useState({ email: '', senha: '' });
  const [loginErro, setLoginErro] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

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

  const [historico, setHistorico] = useState<Retirada[]>([]);
  const [verHistorico, setVerHistorico] = useState(false);

  // ─── LOGIN ──────────────────────────────────────────────────────────────────

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginErro('');
    setLoginLoading(true);

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: loginForm.email,
        password: loginForm.senha,
      });

      if (authError || !authData.user) {
        setLoginErro('Email ou senha incorretos');
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, user_id, nome, email, tipo_usuario, empresa_id, status')
        .eq('user_id', authData.user.id)
        .single();

      if (profileError || !profile) {
        setLoginErro('Perfil não encontrado no sistema');
        await supabase.auth.signOut();
        return;
      }

      if (profile.status !== 'ativo') {
        setLoginErro('Usuário bloqueado. Fale com o administrador.');
        await supabase.auth.signOut();
        return;
      }

      const perfisPermitidos = ['admin', 'operador', 'tecnico', 'dev'];
      if (!perfisPermitidos.includes(profile.tipo_usuario)) {
        setLoginErro('Seu perfil não tem acesso ao Totem');
        await supabase.auth.signOut();
        return;
      }

      if (!profile.empresa_id) {
        setLoginErro('Usuário sem empresa vinculada');
        await supabase.auth.signOut();
        return;
      }

      const { data: sessaoData, error: sessaoError } = await supabase
        .from('totem_sessoes')
        .insert({
          empresa_id: profile.empresa_id,
          operador_id: authData.user.id,
          ativa: true,
        })
        .select()
        .single();

      if (sessaoError || !sessaoData) {
        setLoginErro('Erro ao iniciar sessão do Totem: ' + (sessaoError?.message || ''));
        return;
      }

      await supabase.from('logs_acesso').insert({
        usuario_id: authData.user.id,
        empresa_id: profile.empresa_id,
        acao: 'TOTEM_LOGIN',
        detalhes: { sessao_id: sessaoData.id },
      });

      setSessao({
        id: sessaoData.id,
        operadorId: authData.user.id,
        operadorNome: profile.nome,
        operadorEmail: profile.email || '',
        operadorTipo: profile.tipo_usuario,
        empresaId: profile.empresa_id,
      });

      setLoginForm({ email: '', senha: '' });
      setTimeout(() => buscaRef.current?.focus(), 300);
    } catch {
      setLoginErro('Erro inesperado. Tente novamente.');
    } finally {
      setLoginLoading(false);
    }
  }

  // ─── LOGOUT ─────────────────────────────────────────────────────────────────

  async function handleLogout() {
    if (sessao) {
      await supabase
        .from('totem_sessoes')
        .update({ encerrada_em: new Date().toISOString(), ativa: false })
        .eq('id', sessao.id);
    }
    await supabase.auth.signOut();
    setSessao(null);
    setBusca('');
    setResultados([]);
    setItemSelecionado(null);
    setComprovante(null);
    setHistorico([]);
  }

  // ─── BUSCA ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!sessao || busca.trim().length < 2) {
      setResultados([]);
      return;
    }
    const timer = setTimeout(() => buscarItens(busca.trim()), 400);
    return () => clearTimeout(timer);
  }, [busca, sessao]);

  async function buscarItens(termo: string) {
    if (!sessao) return;
    setBuscando(true);

    try {
      const [produtosRes, pecasRes] = await Promise.all([
        supabase
          .from('produtos')
          .select('id, nome, sku')
          .eq('empresa_id', sessao.empresaId)
          .eq('ativo', true)
          .or(`nome.ilike.%${termo}%,sku.ilike.%${termo}%`)
          .limit(5),
        supabase
          .from('estoque_pecas')
          .select('id, nome, sku, qtd_atual, qtd_reservada, qtd_minima, local_armazem')
          .eq('empresa_id', sessao.empresaId)
          .or(`nome.ilike.%${termo}%,sku.ilike.%${termo}%`)
          .limit(5),
      ]);

      const produtoIds = (produtosRes.data || []).map(p => p.id);
      let estoqueMap: Record<string, { qtd_atual: number; qtd_reservada: number; qtd_minima: number; local_armazem: string | null }> = {};

      if (produtoIds.length > 0) {
        const { data: estoqueData } = await supabase
          .from('estoque')
          .select('produto_id, qtd_atual, qtd_reservada, qtd_minima, local_armazem')
          .eq('empresa_id', sessao.empresaId)
          .in('produto_id', produtoIds);

        if (estoqueData) {
          estoqueData.forEach(e => {
            estoqueMap[e.produto_id] = e;
          });
        }
      }

      const produtos: ItemEstoque[] = (produtosRes.data || [])
        .filter(p => estoqueMap[p.id])
        .map(p => {
          const e = estoqueMap[p.id];
          return {
            id: p.id,
            tipo: 'produto' as const,
            nome: p.nome,
            sku: p.sku,
            qtdAtual: e.qtd_atual,
            qtdReservada: e.qtd_reservada,
            qtdDisponivel: e.qtd_atual - e.qtd_reservada,
            qtdMinima: e.qtd_minima,
            localEstoque: e.local_armazem || undefined,
          };
        });

      const pecas: ItemEstoque[] = (pecasRes.data || []).map(p => ({
        id: p.id,
        tipo: 'peca' as const,
        nome: p.nome,
        sku: p.sku,
        qtdAtual: p.qtd_atual,
        qtdReservada: p.qtd_reservada,
        qtdDisponivel: p.qtd_atual - p.qtd_reservada,
        qtdMinima: p.qtd_minima,
        localEstoque: p.local_armazem || undefined,
      }));

      setResultados([...produtos, ...pecas]);
    } finally {
      setBuscando(false);
    }
  }

  // ─── CONFIRMAR RETIRADA ──────────────────────────────────────────────────────

  async function confirmarRetirada() {
    if (!sessao || !itemSelecionado) return;

    const motivo = motivoSelecionado === 'Outro (especificar)'
      ? motivoCustom.trim()
      : motivoSelecionado;

    if (!motivo || quantidade <= 0) return;

    setConfirmandoRetirada(true);
    setErro(null);

    try {
      const funcao = itemSelecionado.tipo === 'produto'
        ? 'totem_retirar_produto'
        : 'totem_retirar_peca';

      const params = itemSelecionado.tipo === 'produto'
        ? {
            p_empresa_id: sessao.empresaId,
            p_operador_id: sessao.operadorId,
            p_sessao_id: sessao.id,
            p_produto_id: itemSelecionado.id,
            p_quantidade: quantidade,
            p_motivo: motivo,
            p_os_vinculada: osVinculada || null,
          }
        : {
            p_empresa_id: sessao.empresaId,
            p_operador_id: sessao.operadorId,
            p_sessao_id: sessao.id,
            p_peca_id: itemSelecionado.id,
            p_quantidade: quantidade,
            p_motivo: motivo,
            p_os_vinculada: osVinculada || null,
          };

      const { data, error } = await supabase.rpc(funcao as any, params as any);

      if (error) throw error;

      const resultado = data as any;

      if (!resultado.ok) {
        setErro({
          msg: resultado.erro,
          disponivel: resultado.disponivel,
          solicitado: resultado.solicitado,
        });
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        return;
      }

      const comp: ComprovanteDados = {
        nomeItem: resultado.produto_nome || resultado.peca_nome,
        skuItem: resultado.sku,
        quantidade,
        motivo,
        osVinculada: osVinculada || undefined,
        operadorNome: sessao.operadorNome,
        horario: new Date(resultado.criado_em).toLocaleString('pt-BR'),
        estoqueRestante: resultado.estoque_restante,
        retiradaId: resultado.retirada_id,
      };

      setComprovante(comp);

      setHistorico(prev => [{
        id: resultado.retirada_id,
        nomeItem: comp.nomeItem,
        skuItem: comp.skuItem,
        quantidade,
        motivo,
        criadoEm: new Date().toISOString(),
        status: 'confirmada',
      }, ...prev]);

      if (navigator.vibrate) navigator.vibrate(100);

      setBusca('');
      setResultados([]);
      setItemSelecionado(null);
      setQuantidade(1);
      setMotivoSelecionado('');
      setMotivoCustom('');
      setOsVinculada('');
    } catch {
      setErro({ msg: 'Erro ao processar retirada. Tente novamente.' });
    } finally {
      setConfirmandoRetirada(false);
    }
  }

  // ─── RENDER: LOGIN ────────────────────────────────────────────────────────

  if (!sessao) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="text-center mb-10">
            <img src={logo} alt="BR Touch" className="h-20 w-20 rounded-2xl object-cover mx-auto mb-4" />
            <h1 className="text-foreground text-2xl font-display font-bold">Totem de Retirada</h1>
            <p className="text-muted-foreground text-sm mt-1">Faça login para continuar</p>
          </div>

          <Card className="border-border">
            <CardContent className="pt-6">
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="text-muted-foreground text-xs uppercase tracking-wider mb-1 block">Email</label>
                  <Input
                    type="email"
                    value={loginForm.email}
                    onChange={e => setLoginForm(p => ({ ...p, email: e.target.value }))}
                    placeholder="operador@brtouch.com.br"
                    className="h-12 text-base"
                    required
                    autoComplete="email"
                  />
                </div>
                <div>
                  <label className="text-muted-foreground text-xs uppercase tracking-wider mb-1 block">Senha</label>
                  <Input
                    type="password"
                    value={loginForm.senha}
                    onChange={e => setLoginForm(p => ({ ...p, senha: e.target.value }))}
                    placeholder="••••••••"
                    className="h-12 text-base"
                    required
                    autoComplete="current-password"
                  />
                </div>

                {loginErro && (
                  <Alert variant="destructive">
                    <AlertDescription className="text-sm">{loginErro}</AlertDescription>
                  </Alert>
                )}

                <Button type="submit" disabled={loginLoading} className="w-full h-12 text-base font-bold gap-2">
                  {loginLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {loginLoading ? 'Entrando...' : 'Entrar no Totem'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <p className="text-muted-foreground text-xs text-center mt-6">
            BrTouch — Acesso restrito a operadores autorizados
          </p>
        </div>
      </div>
    );
  }

  // ─── RENDER: TOTEM PRINCIPAL ──────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* HEADER */}
      <div className="bg-card border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src={logo} alt="BR Touch" className="h-8 w-8 rounded-lg object-cover" />
          <div>
            <p className="text-foreground font-semibold text-sm">Totem de Retirada</p>
            <p className="text-primary text-xs">
              {sessao.operadorNome} · {sessao.operadorTipo.toUpperCase()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {historico.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setVerHistorico(true)} className="text-xs">
              Histórico ({historico.length})
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleLogout} className="text-destructive border-destructive/30 hover:bg-destructive/10 text-xs gap-1">
            <LogOut className="h-3.5 w-3.5" /> Sair
          </Button>
        </div>
      </div>

      {/* ÁREA PRINCIPAL */}
      <div className="flex-1 flex flex-col items-center justify-start p-6 gap-6">
        {/* BUSCA */}
        <div className="w-full max-w-2xl">
          <label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">
            Buscar produto ou peça (SKU ou nome)
          </label>
          <div className="relative">
            <Input
              ref={buscaRef}
              value={busca}
              onChange={e => {
                setBusca(e.target.value);
                setItemSelecionado(null);
                setErro(null);
              }}
              placeholder="Ex: Impressora Térmica ou BRT-ITX-400..."
              className="h-14 text-lg pr-12"
              autoFocus
            />
            {buscando && (
              <div className="absolute right-4 top-4">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            )}
          </div>

          {/* RESULTADOS */}
          {resultados.length > 0 && !itemSelecionado && (
            <div className="mt-2 bg-card border border-border rounded-xl overflow-hidden divide-y divide-border">
              {resultados.map(item => (
                <button
                  key={`${item.tipo}-${item.id}`}
                  onClick={() => {
                    setItemSelecionado(item);
                    setBusca(item.nome);
                    setResultados([]);
                    setQuantidade(1);
                    setMotivoSelecionado('');
                    setErro(null);
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted transition-colors text-left"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={item.tipo === 'produto' ? 'border-primary text-primary' : 'border-accent text-accent-foreground'}>
                        {item.tipo === 'produto' ? 'PRODUTO' : 'PEÇA'}
                      </Badge>
                      <span className="text-foreground font-medium">{item.nome}</span>
                    </div>
                    <p className="text-muted-foreground text-xs mt-1">
                      SKU: {item.sku}
                      {item.localEstoque && ` · Local: ${item.localEstoque}`}
                    </p>
                  </div>
                  <div className="text-right ml-4 flex-shrink-0">
                    <p className={`text-lg font-display font-bold ${
                      item.qtdDisponivel === 0 ? 'text-destructive' :
                      item.qtdDisponivel <= item.qtdMinima ? 'text-warning' :
                      'text-success'
                    }`}>
                      {item.qtdDisponivel}
                    </p>
                    <p className="text-muted-foreground text-xs">disponível</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {busca.length >= 2 && !buscando && resultados.length === 0 && !itemSelecionado && (
            <div className="mt-2 bg-card border border-border rounded-xl px-4 py-3">
              <p className="text-muted-foreground text-sm text-center">
                Nenhum item encontrado para "<span className="text-foreground">{busca}</span>"
              </p>
            </div>
          )}
        </div>

        {/* FORMULÁRIO DE RETIRADA */}
        {itemSelecionado && (
          <div className="w-full max-w-2xl space-y-4">
            {/* CARD DO ITEM */}
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start justify-between">
                  <div>
                    <Badge variant="outline" className={itemSelecionado.tipo === 'produto' ? 'border-primary text-primary' : 'border-accent text-accent-foreground'}>
                      {itemSelecionado.tipo === 'produto' ? 'PRODUTO' : 'PEÇA'}
                    </Badge>
                    <h3 className="text-foreground text-lg font-semibold mt-1">{itemSelecionado.nome}</h3>
                    <p className="text-muted-foreground text-sm">SKU: {itemSelecionado.sku}</p>
                    {itemSelecionado.localEstoque && (
                      <p className="text-muted-foreground text-sm">📍 {itemSelecionado.localEstoque}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <div className={`text-3xl font-display font-bold ${
                      itemSelecionado.qtdDisponivel === 0 ? 'text-destructive' :
                      itemSelecionado.qtdDisponivel <= itemSelecionado.qtdMinima ? 'text-warning' :
                      'text-success'
                    }`}>
                      {itemSelecionado.qtdDisponivel}
                    </div>
                    <p className="text-muted-foreground text-xs">disponível</p>
                    <p className="text-muted-foreground/60 text-xs mt-1">
                      {itemSelecionado.qtdAtual} total · {itemSelecionado.qtdReservada} reservado
                    </p>
                  </div>
                </div>

                {itemSelecionado.qtdDisponivel === 0 && (
                  <Alert variant="destructive" className="mt-3">
                    <AlertDescription className="text-sm font-medium">
                      ⛔ Sem estoque disponível — retirada será bloqueada
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>

            {/* QUANTIDADE */}
            <div>
              <label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Quantidade</label>
              <div className="flex items-center gap-3">
                <Button variant="outline" size="lg" onClick={() => setQuantidade(q => Math.max(1, q - 1))} className="w-14 h-14 text-xl" disabled={quantidade <= 1}>−</Button>
                <Input
                  type="number"
                  value={quantidade}
                  onChange={e => setQuantidade(Math.max(1, parseInt(e.target.value) || 1))}
                  className="h-14 text-center text-2xl font-display font-bold w-24"
                  min={1}
                  max={itemSelecionado.qtdDisponivel}
                />
                <Button variant="outline" size="lg" onClick={() => setQuantidade(q => Math.min(itemSelecionado.qtdDisponivel, q + 1))} className="w-14 h-14 text-xl" disabled={quantidade >= itemSelecionado.qtdDisponivel}>+</Button>
                <span className="text-muted-foreground text-sm">máx. {itemSelecionado.qtdDisponivel}</span>
              </div>
            </div>

            {/* MOTIVO */}
            <div>
              <label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Motivo da retirada (obrigatório)</label>
              <div className="grid grid-cols-1 gap-2">
                {MOTIVOS.map(motivo => (
                  <button
                    key={motivo}
                    onClick={() => setMotivoSelecionado(motivo)}
                    className={`px-4 py-3 rounded-xl text-left text-sm font-medium border transition-all ${
                      motivoSelecionado === motivo
                        ? 'bg-primary/10 border-primary text-primary'
                        : 'bg-card border-border text-muted-foreground hover:border-primary/40'
                    }`}
                  >
                    {motivo}
                  </button>
                ))}
              </div>

              {motivoSelecionado === 'Outro (especificar)' && (
                <Input
                  value={motivoCustom}
                  onChange={e => setMotivoCustom(e.target.value)}
                  placeholder="Descreva o motivo..."
                  className="mt-2 h-12"
                  autoFocus
                />
              )}
            </div>

            {/* OS VINCULADA */}
            <div>
              <label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Nº da OS vinculada (opcional)</label>
              <Input
                value={osVinculada}
                onChange={e => setOsVinculada(e.target.value.toUpperCase())}
                placeholder="Ex: OS-2024-0042"
                className="h-12"
              />
            </div>

            {/* ERRO */}
            {erro && (
              <Alert variant="destructive">
                <AlertDescription>
                  <p className="font-bold text-base">{erro.msg}</p>
                  {erro.disponivel !== undefined && (
                    <p className="text-sm mt-1">Disponível: {erro.disponivel} · Solicitado: {erro.solicitado}</p>
                  )}
                </AlertDescription>
              </Alert>
            )}

            {/* BOTÕES */}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  setItemSelecionado(null);
                  setBusca('');
                  setMotivoSelecionado('');
                  setMotivoCustom('');
                  setOsVinculada('');
                  setErro(null);
                  setTimeout(() => buscaRef.current?.focus(), 100);
                }}
                className="flex-1 h-14 text-base"
              >
                Cancelar
              </Button>

              <Button
                size="lg"
                onClick={confirmarRetirada}
                disabled={
                  confirmandoRetirada ||
                  !motivoSelecionado ||
                  (motivoSelecionado === 'Outro (especificar)' && !motivoCustom.trim()) ||
                  quantidade <= 0 ||
                  itemSelecionado.qtdDisponivel <= 0
                }
                className="flex-1 h-14 text-base font-bold gap-2"
              >
                {confirmandoRetirada ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {confirmandoRetirada ? 'Processando...' : '✓ Confirmar Retirada'}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: COMPROVANTE */}
      <Dialog open={!!comprovante} onOpenChange={() => setComprovante(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl">✅ Retirada Registrada</DialogTitle>
          </DialogHeader>

          {comprovante && (
            <div className="space-y-4">
              <div id="comprovante-print" className="bg-card rounded-xl p-5 font-mono text-sm border border-border">
                <div className="text-center mb-4">
                  <p className="font-bold text-lg">BrTouch</p>
                  <p className="text-xs text-muted-foreground">Comprovante de Retirada</p>
                  <p className="text-xs text-muted-foreground">{comprovante.horario}</p>
                </div>
                <Separator className="mb-4" />
                <div className="space-y-2">
                  <div className="flex justify-between"><span className="text-muted-foreground">Item:</span><span className="font-bold text-right max-w-[180px]">{comprovante.nomeItem}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">SKU:</span><span className="font-bold">{comprovante.skuItem}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Qtd. retirada:</span><span className="font-bold text-lg">{comprovante.quantidade}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Estoque restante:</span><span className={`font-bold ${comprovante.estoqueRestante <= 2 ? 'text-destructive' : 'text-success'}`}>{comprovante.estoqueRestante}</span></div>
                  <Separator />
                  <div className="flex justify-between"><span className="text-muted-foreground">Motivo:</span><span className="font-medium text-right max-w-[180px]">{comprovante.motivo}</span></div>
                  {comprovante.osVinculada && <div className="flex justify-between"><span className="text-muted-foreground">OS:</span><span className="font-bold">{comprovante.osVinculada}</span></div>}
                  <Separator />
                  <div className="flex justify-between"><span className="text-muted-foreground">Operador:</span><span className="font-bold">{comprovante.operadorNome}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">ID:</span><span className="text-xs text-muted-foreground">{comprovante.retiradaId.slice(0, 8)}...</span></div>
                </div>
              </div>

              <DialogFooter className="flex-col gap-2 sm:flex-col">
                <Button onClick={() => window.print()} variant="outline" className="w-full">🖨️ Imprimir Comprovante</Button>
                <Button
                  onClick={() => {
                    setComprovante(null);
                    setTimeout(() => buscaRef.current?.focus(), 100);
                  }}
                  className="w-full font-bold h-12"
                >
                  Nova Retirada
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: HISTÓRICO DA SESSÃO */}
      <Dialog open={verHistorico} onOpenChange={setVerHistorico}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Retiradas desta sessão</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {historico.map(r => (
              <div key={r.id} className={`p-3 rounded-xl border ${r.status === 'bloqueada' ? 'border-destructive/30 bg-destructive/5' : 'border-border bg-card'}`}>
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-foreground">{r.nomeItem}</p>
                    <p className="text-xs text-muted-foreground">{r.skuItem} · {r.motivo}</p>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${r.status === 'bloqueada' ? 'text-destructive line-through' : 'text-success'}`}>{r.quantidade}x</p>
                    <p className="text-xs text-muted-foreground">{new Date(r.criadoEm).toLocaleTimeString('pt-BR')}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* FOOTER */}
      <footer className="h-12 border-t border-border bg-card flex items-center justify-center">
        <p className="text-xs text-muted-foreground">BR Touch · Totem de Autoatendimento v2.0</p>
      </footer>
    </div>
  );
}
