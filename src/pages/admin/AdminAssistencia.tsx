import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Wrench, Search, ChevronRight, Clock, AlertTriangle, CheckCircle2,
  XCircle, Play, Package, Plus, X, Scissors, RefreshCw, FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { fmtBRL, criarMovimentacao } from '@/lib/supabase-helpers';
import EmptyState from '@/components/EmptyState';
import ConfirmDialog from '@/components/ConfirmDialog';

type StatusOS = 'aberta' | 'em_diagnostico' | 'em_reparo' | 'aguardando_peca' | 'concluida' | 'cancelada';

const STATUS_PIPELINE: StatusOS[] = ['aberta', 'em_diagnostico', 'aguardando_peca', 'em_reparo', 'concluida'];

const STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string }> = {
  aberta: { label: 'Aberta', color: 'text-info', bgColor: 'bg-info/10' },
  em_diagnostico: { label: 'Diagnóstico', color: 'text-muted-foreground', bgColor: 'bg-muted' },
  aguardando_peca: { label: 'Aguard. Peça', color: 'text-warning', bgColor: 'bg-warning/10' },
  em_reparo: { label: 'Em Reparo', color: 'text-amber-500', bgColor: 'bg-amber-500/10' },
  concluida: { label: 'Concluída', color: 'text-success', bgColor: 'bg-success/10' },
  cancelada: { label: 'Cancelada', color: 'text-destructive', bgColor: 'bg-destructive/10' },
  sem_viabilidade: { label: 'Sem Viabilidade', color: 'text-destructive', bgColor: 'bg-destructive/10' },
};

type MainTab = 'ordens' | 'desmontagem';

export default function AdminAssistencia() {
  const { toast } = useToast();
  const { profile } = useAuth();
  const empresaId = profile?.empresa_id;

  const [mainTab, setMainTab] = useState<MainTab>('ordens');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Data
  const [ordens, setOrdens] = useState<any[]>([]);
  const [desmontagens, setDesmontagens] = useState<any[]>([]);
  const [pecasEstoque, setPecasEstoque] = useState<any[]>([]);

  // Detail
  const [selectedOS, setSelectedOS] = useState<any | null>(null);
  const [osPecas, setOsPecas] = useState<any[]>([]);
  const [osLogs, setOsLogs] = useState<any[]>([]);

  useEffect(() => {
    if (!selectedOS || profile?.tipo_usuario !== 'admin') {
      setOsLogs([]);
      return;
    }
    const loadLogs = async () => {
      try {
        const { data } = await supabase.from('logs_atividades' as any)
          .select('*')
          .eq('referencia_id', selectedOS.id)
          .order('created_at', { ascending: false });
        if (data) setOsLogs(data);
      } catch (err) { }
    };
    loadLogs();
  }, [selectedOS?.id, profile?.tipo_usuario]);

  // Nova OS
  const [newOsModal, setNewOsModal] = useState(false);
  const [newOsItemId, setNewOsItemId] = useState('');
  const [newOsDiag, setNewOsDiag] = useState('');
  const [creatingOs, setCreatingOs] = useState(false);
  const [itensDisponiveis, setItensDisponiveis] = useState<any[]>([]);

  // Modals
  const [reserveModal, setReserveModal] = useState(false);
  const [reservePecaId, setReservePecaId] = useState('');
  const [reserveQtd, setReserveQtd] = useState('1');
  const [concludeModal, setConcludeModal] = useState(false);
  const [concludeResult, setConcludeResult] = useState<'reparado' | 'nao_reparado'>('reparado');
  const [concludeSolucao, setConcludeSolucao] = useState('');

  // Desmontagem
  const [addPartModal, setAddPartModal] = useState<string | null>(null);
  const [newPartNome, setNewPartNome] = useState('');
  const [newPartSku, setNewPartSku] = useState('');
  const [newPartCusto, setNewPartCusto] = useState('');
  const [newPartQtd, setNewPartQtd] = useState('1');
  const [confirmConcluirDsm, setConfirmConcluirDsm] = useState<string | null>(null);

  // ── Load ──
  const loadData = useCallback(async () => {
    if (!empresaId) return;
    setLoading(true);
    try {
      const [osRes, dsmRes, pecRes, itensRes] = await Promise.all([
        supabase.from('ordens_servico')
          .select('*, itens(sku_item, marca, modelo, categoria, estado_atual)')
          .eq('empresa_id', empresaId)
          .order('created_at', { ascending: false }),
        supabase.from('desmontagens')
          .select('*, itens(sku_item, marca, modelo, categoria), desmontagem_pecas(*)')
          .eq('empresa_id', empresaId)
          .order('created_at', { ascending: false }),
        supabase.from('estoque_pecas')
          .select('*')
          .eq('empresa_id', empresaId)
          .order('nome'),
        supabase.from('itens')
          .select('id, sku_item, modelo, marca')
          .eq('empresa_id', empresaId)
          .neq('estado_atual', 'desmontado')
          .order('created_at', { ascending: false }),
      ]);
      setOrdens(osRes.data || []);
      setDesmontagens(dsmRes.data || []);
      setPecasEstoque(pecRes.data || []);
      setItensDisponiveis(itensRes.data || []);
    } catch {
      toast({ title: 'Erro ao carregar dados', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [empresaId]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Load OS pecas when selected ──
  useEffect(() => {
    if (!selectedOS) { setOsPecas([]); return; }
    supabase.from('os_pecas')
      .select('*, estoque_pecas(nome, sku)')
      .eq('os_id', selectedOS.id)
      .then(({ data }) => setOsPecas(data || []));
  }, [selectedOS?.id]);

  // ── Filtered ──
  const filteredOrdens = useMemo(() => {
    return ordens.filter(os => {
      const s = search.toLowerCase();
      const matchSearch = os.numero_os.toLowerCase().includes(s) ||
        os.itens?.modelo?.toLowerCase().includes(s) ||
        os.itens?.marca?.toLowerCase().includes(s);
      const matchStatus = statusFilter === 'all' || os.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [ordens, search, statusFilter]);

  // ── Advance status ──
  const advanceStatus = async (os: any) => {
    const idx = STATUS_PIPELINE.indexOf(os.status);
    if (idx < 0 || idx >= STATUS_PIPELINE.length - 1) return;
    const next = STATUS_PIPELINE[idx + 1];
    setSaving(true);
    const updates: any = { status: next };
    if (next === 'em_diagnostico' || next === 'em_reparo') updates.data_inicio = new Date().toISOString();
    const { error } = await supabase.from('ordens_servico').update(updates).eq('id', os.id);
    if (error) { toast({ title: 'Erro ao atualizar status', variant: 'destructive' }); }
    else {
      // Update item state if entering repair
      if (next === 'em_reparo') {
        await supabase.from('itens').update({ estado_atual: 'em_reparo' }).eq('id', os.item_id);
      }
      toast({ title: 'Status atualizado' });
      await loadData();
      if (selectedOS?.id === os.id) setSelectedOS(null);

      try {
        const tecnicoNome = profile?.nome?.split(' ')[0] || 'Técnico';
        await supabase.from('logs_atividades' as any).insert({
          empresa_id: empresaId,
          usuario_id: profile?.user_id,
          acao: 'Avanço de Etapa',
          descricao: `A OS ${os.numero_os} avançou para "${next.replace('_', ' ')}" por ${tecnicoNome}.`,
          referencia_tipo: 'ordem_servico',
          referencia_id: os.id
        });
      } catch (err) { }
    }
    setSaving(false);
  };

  // ── Create Nova OS ──
  const createOS = async () => {
    if (!newOsItemId || !empresaId) { toast({ title: 'Selecione um aparelho', variant: 'destructive' }); return; }
    setCreatingOs(true);
    const numOS = `OS-${Math.floor(Math.random() * 100000).toString().padStart(5, '0')}`;
    const { error } = await supabase.from('ordens_servico').insert({
      empresa_id: empresaId,
      item_id: newOsItemId,
      numero_os: numOS,
      diagnostico: newOsDiag || null,
      status: 'aberta'
    });
    setCreatingOs(false);
    if (error) { toast({ title: 'Erro ao criar OS', description: error.message, variant: 'destructive' }); }
    else {
      toast({ title: 'OS criada com sucesso', description: numOS });
      setNewOsModal(false);
      setNewOsItemId('');
      setNewOsDiag('');
      loadData();
    }
  };

  // ── Reserve part ──
  const reservePart = async () => {
    if (!selectedOS || !reservePecaId || !empresaId) return;
    const qtd = parseInt(reserveQtd) || 0;
    if (qtd <= 0) return;
    const peca = pecasEstoque.find(p => p.id === reservePecaId);
    if (!peca) return;
    const disp = peca.qtd_atual - peca.qtd_reservada;
    if (qtd > disp) {
      toast({ title: 'Estoque insuficiente', description: `Disponível: ${disp}`, variant: 'destructive' });
      return;
    }
    setSaving(true);
    // 1. Create os_pecas record
    const { error: e1 } = await supabase.from('os_pecas').insert({
      os_id: selectedOS.id,
      peca_id: reservePecaId,
      qtd_reservada: qtd,
      status: 'reservada',
    });
    if (e1) { toast({ title: 'Erro ao reservar', description: e1.message, variant: 'destructive' }); setSaving(false); return; }
    // 2. Update estoque_pecas
    await supabase.from('estoque_pecas').update({ qtd_reservada: peca.qtd_reservada + qtd }).eq('id', reservePecaId);
    // 3. Register movement
    await criarMovimentacao({
      empresa_id: empresaId,
      entidade_tipo: 'peca',
      entidade_id: reservePecaId,
      tipo: 'reserva',
      quantidade: qtd,
      motivo: `Reserva para OS ${selectedOS.numero_os}`,
      referencia_tipo: 'os',
      referencia_id: selectedOS.id,
      usuario_id: profile?.user_id,
    });
    toast({ title: 'Peça reservada', description: `${qtd}x ${peca.nome}` });
    setReserveModal(false);
    setReservePecaId('');
    setReserveQtd('1');
    await loadData();
    // Reload os_pecas
    const { data } = await supabase.from('os_pecas').select('*, estoque_pecas(nome, sku)').eq('os_id', selectedOS.id);
    setOsPecas(data || []);
    setSaving(false);
  };

  // ── Conclude OS ──
  const concludeOS = async () => {
    if (!selectedOS || !empresaId) return;
    setSaving(true);
    const isReparado = concludeResult === 'reparado';
    const newStatus = isReparado ? 'concluida' : 'cancelada';
    const resultado = isReparado ? 'reparado' : 'nao_reparado';
    const newItemState = isReparado ? 'reparado' : 'sem_viabilidade';

    // 1. Update OS
    await supabase.from('ordens_servico').update({
      status: newStatus,
      resultado,
      solucao: concludeSolucao || null,
      data_conclusao: new Date().toISOString(),
    }).eq('id', selectedOS.id);

    // 2. Update item state
    await supabase.from('itens').update({ estado_atual: newItemState }).eq('id', selectedOS.item_id);

    // 3. Handle peças
    for (const op of osPecas) {
      if (isReparado) {
        // Mark as used, deduct from actual stock
        await supabase.from('os_pecas').update({ qtd_utilizada: op.qtd_reservada, status: 'utilizada' }).eq('id', op.id);
        const peca = pecasEstoque.find(p => p.id === op.peca_id);
        if (peca) {
          await supabase.from('estoque_pecas').update({
            qtd_atual: peca.qtd_atual - op.qtd_reservada,
            qtd_reservada: peca.qtd_reservada - op.qtd_reservada,
          }).eq('id', op.peca_id);
          await criarMovimentacao({
            empresa_id: empresaId,
            entidade_tipo: 'peca',
            entidade_id: op.peca_id,
            tipo: 'saida',
            quantidade: op.qtd_reservada,
            motivo: `Utilizada na OS ${selectedOS.numero_os}`,
            referencia_tipo: 'os',
            referencia_id: selectedOS.id,
            usuario_id: profile?.user_id,
          });
        }
      } else {
        // Return reservation
        await supabase.from('os_pecas').update({ status: 'devolvida' }).eq('id', op.id);
        const peca = pecasEstoque.find(p => p.id === op.peca_id);
        if (peca) {
          await supabase.from('estoque_pecas').update({
            qtd_reservada: peca.qtd_reservada - op.qtd_reservada,
          }).eq('id', op.peca_id);
          await criarMovimentacao({
            empresa_id: empresaId,
            entidade_tipo: 'peca',
            entidade_id: op.peca_id,
            tipo: 'cancelamento_reserva',
            quantidade: op.qtd_reservada,
            motivo: `Devolução - OS ${selectedOS.numero_os} sem viabilidade`,
            referencia_tipo: 'os',
            referencia_id: selectedOS.id,
            usuario_id: profile?.user_id,
          });
        }
      }
    }

    // 4. If sem viabilidade → create desmontagem
    if (!isReparado) {
      await supabase.from('desmontagens').insert({
        empresa_id: empresaId,
        item_id: selectedOS.item_id,
        responsavel_id: profile?.user_id || null,
        notas: `Originada da OS ${selectedOS.numero_os}`,
      });
      toast({ title: 'Desmontagem criada', description: 'Item enviado para desmontagem (irreversível).', variant: 'destructive' });
    } else {
      toast({ title: 'OS Concluída', description: `${selectedOS.numero_os} finalizada com sucesso.` });
    }

    try {
      const tecnicoNome = profile?.nome?.split(' ')[0] || 'Técnico';
      await supabase.from('logs_atividades' as any).insert({
        empresa_id: empresaId,
        usuario_id: profile?.user_id,
        acao: 'OS Finalizada',
        descricao: `OS ${selectedOS.numero_os} foi finalizada por ${tecnicoNome} (${isReparado ? 'Reparado' : 'Sem Viabilidade'})`,
        referencia_tipo: 'ordem_servico',
        referencia_id: selectedOS.id
      });
    } catch (err) { }

    setSelectedOS(null);
    setConcludeModal(false);
    setConcludeSolucao('');
    await loadData();
    setSaving(false);
  };

  // ── Desmontagem: add part ──
  const addExtractedPart = async (dsmId: string) => {
    if (!newPartNome || !newPartCusto || !empresaId) return;
    setSaving(true);
    const { error } = await supabase.from('desmontagem_pecas').insert({
      desmontagem_id: dsmId,
      nome: newPartNome,
      sku: newPartSku || null,
      quantidade: parseInt(newPartQtd) || 1,
      custo_estimado: parseFloat(newPartCusto) || 0,
      status: 'aprovada' as const,
    });
    if (error) { toast({ title: 'Erro ao registrar peça', variant: 'destructive' }); }
    else { toast({ title: 'Peça registrada' }); }
    setAddPartModal(null);
    setNewPartNome(''); setNewPartSku(''); setNewPartCusto(''); setNewPartQtd('1');
    await loadData();
    setSaving(false);
  };

  // ── Update part status ──
  const updatePartStatus = async (dsmId: string, partId: string, status: string) => {
    setSaving(true);
    await supabase.from('desmontagem_pecas').update({ status: status as any }).eq('id', partId);

    if (status === 'aprovada' && empresaId) {
      // Get the part details
      const { data: part } = await supabase.from('desmontagem_pecas').select('*').eq('id', partId).single();
      if (part && part.peca_estoque_id) {
        // Increment stock
        const { data: peca } = await supabase.from('estoque_pecas').select('qtd_atual').eq('id', part.peca_estoque_id).single();
        if (peca) {
          await supabase.from('estoque_pecas').update({ qtd_atual: peca.qtd_atual + part.quantidade }).eq('id', part.peca_estoque_id);
          await criarMovimentacao({
            empresa_id: empresaId,
            entidade_tipo: 'peca',
            entidade_id: part.peca_estoque_id,
            tipo: 'entrada',
            quantidade: part.quantidade,
            motivo: 'Peça aprovada em desmontagem',
            referencia_tipo: 'desmontagem',
            referencia_id: dsmId,
            usuario_id: profile?.user_id,
          });
        }
      }
    }

    // Update valor_recuperado
    const dsm = desmontagens.find(d => d.id === dsmId);
    if (dsm) {
      const pecas = dsm.desmontagem_pecas || [];
      const updatedPecas = pecas.map((p: any) => p.id === partId ? { ...p, status } : p);
      const valorRec = updatedPecas.filter((p: any) => p.status === 'aprovada').reduce((s: number, p: any) => s + Number(p.custo_estimado) * (p.quantidade || 1), 0);
      await supabase.from('desmontagens').update({ valor_recuperado: valorRec }).eq('id', dsmId);
    }

    toast({ title: status === 'aprovada' ? 'Peça aprovada → Estoque' : 'Peça reprovada' });
    await loadData();
    setSaving(false);
  };

  // ── Conclude desmontagem ──
  const concludeDesmontagem = async (dsmId: string) => {
    setSaving(true);
    await supabase.from('desmontagens').update({ status: 'concluida', updated_at: new Date().toISOString() }).eq('id', dsmId);
    toast({ title: 'Desmontagem concluída' });
    setConfirmConcluirDsm(null);
    await loadData();
    setSaving(false);
  };

  // ── KPIs ──
  const kpis = useMemo(() => {
    const abertas = ordens.filter(o => !['concluida', 'cancelada'].includes(o.status)).length;
    const concluidas = ordens.filter(o => o.status === 'concluida').length;
    const semViab = ordens.filter(o => o.resultado === 'nao_reparado').length;
    const dsmAtivas = desmontagens.filter(d => d.status === 'em_andamento').length;
    return [
      { label: 'OS Abertas', value: abertas, accent: 'border-l-info' },
      { label: 'Concluídas', value: concluidas, accent: 'border-l-success' },
      { label: 'Sem Viabilidade', value: semViab, accent: 'border-l-destructive' },
      { label: 'Desmontagens', value: dsmAtivas, accent: 'border-l-warning' },
    ];
  }, [ordens, desmontagens]);

  const getDaysOpen = (createdAt: string) => {
    const diff = Date.now() - new Date(createdAt).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto overflow-x-hidden pb-24 md:pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Assistência Técnica</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Ordens de serviço e desmontagens</p>
        </div>
        <div className="flex gap-2">
          <Button variant="default" onClick={() => setNewOsModal(true)} className="gap-2 shadow-md hidden sm:flex">
            <Plus className="h-4 w-4" /> Nova OS
          </Button>
          <Button variant="outline" size="sm" onClick={() => setNewOsModal(true)} className="sm:hidden px-2">
            <Plus className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={loadData} disabled={saving} className="gap-2 hidden sm:flex">
            <RefreshCw className={`h-4 w-4 ${saving ? 'animate-spin' : ''}`} /> Atualizar
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi, i) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
            className={`bg-card rounded-xl p-4 border-l-4 ${kpi.accent}`}
          >
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{kpi.label}</span>
            <p className="text-2xl font-display font-bold text-foreground mt-1">{kpi.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-muted p-1 rounded-xl w-full sm:w-fit overflow-x-auto" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        {([
          { key: 'ordens' as MainTab, label: 'Ordens de Serviço', icon: Wrench },
          { key: 'desmontagem' as MainTab, label: 'Desmontagem', icon: Scissors },
        ]).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setMainTab(key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${mainTab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {/* ═══ ORDENS ═══ */}
      {mainTab === 'ordens' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar OS, modelo, marca..." className="pl-9 h-11" />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              {['all', ...STATUS_PIPELINE].map(s => {
                const cfg = s === 'all' ? { label: 'Todas' } : STATUS_CONFIG[s] || { label: s };
                const count = s === 'all' ? ordens.length : ordens.filter(o => o.status === s).length;
                return (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${statusFilter === s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    {cfg.label} <span className="ml-1 opacity-70">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* OS List */}
          {filteredOrdens.length === 0 ? (
            <EmptyState icon={Wrench} title="Nenhuma OS encontrada" description="Ajuste os filtros ou crie uma nova ordem de serviço." />
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredOrdens.map(os => {
                const cfg = STATUS_CONFIG[os.status] || STATUS_CONFIG.aberta;
                const dias = getDaysOpen(os.created_at);
                const atrasada = dias > 15 && !['concluida', 'cancelada'].includes(os.status);
                return (
                  <motion.div
                    key={os.id}
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    className={`bg-card rounded-xl overflow-hidden border transition-all ${selectedOS?.id === os.id ? 'border-primary shadow-md' : 'border-border hover:border-muted-foreground/30'}`}
                  >
                    <div
                      onClick={() => setSelectedOS(selectedOS?.id === os.id ? null : os)}
                      className="flex items-center gap-3 p-4 cursor-pointer"
                    >
                      <div className={`h-10 w-10 rounded-xl ${cfg.bgColor} flex items-center justify-center shrink-0`}>
                        <Wrench className={`h-5 w-5 ${cfg.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-foreground text-sm">{os.numero_os}</span>
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${cfg.bgColor} ${cfg.color}`}>{cfg.label}</span>
                          {atrasada && <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-destructive/10 text-destructive">ATRASADA</span>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {os.itens?.marca} {os.itens?.modelo} · {os.itens?.sku_item}
                        </p>
                      </div>
                      <div className="text-right shrink-0 hidden sm:block">
                        <p className="text-xs text-muted-foreground">{dias}d aberta</p>
                      </div>
                      <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${selectedOS?.id === os.id ? 'rotate-90' : ''}`} />
                    </div>

                    <AnimatePresence>
                      {selectedOS?.id === os.id && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="border-t border-border bg-muted/10"
                        >
                          <div className="p-4 md:p-5 space-y-5">
                            {/* Item info */}
                            <div className="bg-muted/50 rounded-xl p-4 space-y-1">
                              <p className="text-sm font-medium text-foreground">{os.itens?.marca} {os.itens?.modelo}</p>
                              <p className="text-xs text-muted-foreground">{os.itens?.sku_item} · {os.itens?.categoria}</p>
                            </div>

                            {/* Diagnóstico */}
                            <div>
                              <span className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Diagnóstico</span>
                              <p className="text-sm text-foreground mt-1">{os.diagnostico || <span className="italic text-muted-foreground">Não registrado</span>}</p>
                            </div>

                            {/* Peças */}
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Peças Reservadas</span>
                                {!['concluida', 'cancelada'].includes(os.status) && (
                                  <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setReserveModal(true); }} className="h-7 text-xs gap-1">
                                    <Plus className="h-3 w-3" /> Reservar
                                  </Button>
                                )}
                              </div>
                              {osPecas.length === 0 ? (
                                <p className="text-xs text-muted-foreground italic">Nenhuma peça reservada</p>
                              ) : (
                                <div className="space-y-2">
                                  {osPecas.map(op => (
                                    <div key={op.id} className="flex items-center gap-2 text-sm p-2 rounded-lg bg-muted/50">
                                      <Package className="h-4 w-4 text-muted-foreground shrink-0" />
                                      <div className="flex-1 min-w-0">
                                        <p className="text-foreground text-xs font-medium truncate">{op.estoque_pecas?.nome || '—'}</p>
                                        <p className="text-[10px] text-muted-foreground">{op.estoque_pecas?.sku} · Qtd: {op.qtd_reservada}</p>
                                      </div>
                                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${op.status === 'reservada' ? 'bg-warning/10 text-warning' :
                                        op.status === 'utilizada' ? 'bg-success/10 text-success' :
                                          'bg-muted text-muted-foreground'
                                        }`}>{op.status}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Histórico de OS (Somente Admin) */}
                            {profile?.tipo_usuario === 'admin' && (
                              <div className="pt-2 border-t border-border/50">
                                <span className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Histórico de Atividades</span>
                                {osLogs.length === 0 ? (
                                  <p className="text-xs text-muted-foreground italic mt-1">Nenhum histórico registrado</p>
                                ) : (
                                  <div className="mt-3 space-y-3 max-h-[160px] overflow-y-auto pr-2">
                                    {osLogs.map(log => (
                                      <div key={log.id} className="flex gap-2 text-xs border-l-2 border-primary/50 pl-2.5 py-0.5">
                                        <div className="flex flex-col gap-0.5">
                                          <div className="flex items-center gap-2">
                                            <span className="font-bold text-foreground">{log.acao}</span>
                                            <span className="text-[9px] text-muted-foreground/70">
                                              {new Date(log.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                                            </span>
                                          </div>
                                          <span className="text-muted-foreground">{log.descricao}</span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Actions */}
                            {!['concluida', 'cancelada'].includes(os.status) && (
                              <div className="space-y-2 pt-2 border-t border-border">
                                {STATUS_PIPELINE.indexOf(os.status) < STATUS_PIPELINE.length - 1 && os.status !== 'em_reparo' && (
                                  <Button onClick={(e) => { e.stopPropagation(); advanceStatus(os); }} className="w-full gap-2 h-11" disabled={saving}>
                                    <Play className="h-4 w-4" />
                                    Avançar para {STATUS_CONFIG[STATUS_PIPELINE[STATUS_PIPELINE.indexOf(os.status) + 1]]?.label}
                                  </Button>
                                )}
                                {os.status === 'em_reparo' && (
                                  <Button onClick={(e) => { e.stopPropagation(); setConcludeResult('reparado'); setConcludeModal(true); }} variant="outline" className="w-full gap-2 h-11" disabled={saving}>
                                    <CheckCircle2 className="h-4 w-4" /> Concluir OS
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ═══ DESMONTAGEM ═══ */}
      {mainTab === 'desmontagem' && (
        <div className="space-y-4">
          {desmontagens.length === 0 ? (
            <EmptyState icon={Scissors} title="Nenhuma desmontagem" description="Desmontagens são criadas quando uma OS é concluída sem viabilidade." />
          ) : (
            desmontagens.map(dsm => (
              <motion.div key={dsm.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="bg-card rounded-xl overflow-hidden border border-border">
                <div className="p-4 md:p-5 border-b border-border flex items-center gap-3 flex-wrap">
                  <div className="h-10 w-10 rounded-xl bg-warning/10 flex items-center justify-center shrink-0">
                    <Scissors className="h-5 w-5 text-warning" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-bold text-foreground">{dsm.itens?.marca} {dsm.itens?.modelo}</p>
                    <p className="text-xs text-muted-foreground">{dsm.itens?.sku_item}</p>
                  </div>
                  <span className={`text-xs px-3 py-1 rounded-full font-bold ${dsm.status === 'em_andamento' ? 'bg-warning/10 text-warning' : 'bg-success/10 text-success'}`}>
                    {dsm.status === 'em_andamento' ? 'Em andamento' : 'Concluída'}
                  </span>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Recuperado</p>
                    <p className="font-display font-bold text-success">{fmtBRL(Number(dsm.valor_recuperado))}</p>
                  </div>
                </div>

                <div className="p-4 md:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Peças Extraídas</span>
                    {dsm.status === 'em_andamento' && (
                      <Button size="sm" variant="outline" onClick={() => setAddPartModal(dsm.id)} className="h-8 text-xs gap-1">
                        <Plus className="h-3 w-3" /> Registrar Peça
                      </Button>
                    )}
                  </div>

                  {(!dsm.desmontagem_pecas || dsm.desmontagem_pecas.length === 0) ? (
                    <p className="text-xs text-muted-foreground italic">Nenhuma peça extraída ainda.</p>
                  ) : (
                    <div className="space-y-2">
                      {dsm.desmontagem_pecas.map((peca: any) => (
                        <div key={peca.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground">{peca.nome}</p>
                            <p className="text-xs text-muted-foreground">{peca.sku || '—'} · {fmtBRL(Number(peca.custo_estimado))} × {peca.quantidade}</p>
                          </div>
                          {dsm.status === 'em_andamento' && peca.status === 'aprovada' ? (
                            <div className="flex gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => updatePartStatus(dsm.id, peca.id, 'reprovada')} className="h-7 text-xs gap-1 text-destructive border-destructive/30" disabled={saving}>
                                <XCircle className="h-3 w-3" /> Reprovar
                              </Button>
                            </div>
                          ) : (
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${peca.status === 'aprovada' ? 'bg-success/10 text-success' :
                              peca.status === 'reprovada' ? 'bg-destructive/10 text-destructive' :
                                'bg-muted text-muted-foreground'
                              }`}>
                              {peca.status === 'aprovada' ? '✓ Estoque' : peca.status === 'reprovada' ? '✕ Descartada' : peca.status}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {dsm.status === 'em_andamento' && dsm.desmontagem_pecas?.length > 0 && (
                    <Button onClick={() => setConfirmConcluirDsm(dsm.id)} className="w-full mt-2 gap-2 h-11" disabled={saving}>
                      <CheckCircle2 className="h-4 w-4" /> Concluir Desmontagem
                    </Button>
                  )}
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Reserve Part Modal */}
      <Dialog open={reserveModal} onOpenChange={setReserveModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Reservar Peça</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Peça</Label>
              <Select value={reservePecaId} onValueChange={setReservePecaId}>
                <SelectTrigger className="h-11"><SelectValue placeholder="Selecione uma peça" /></SelectTrigger>
                <SelectContent>
                  {pecasEstoque.filter(p => (p.qtd_atual - p.qtd_reservada) > 0).map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nome} ({p.sku}) — Disp: {p.qtd_atual - p.qtd_reservada}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Quantidade</Label>
              <Input type="number" min="1" value={reserveQtd} onChange={e => setReserveQtd(e.target.value)} className="h-11" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReserveModal(false)}>Cancelar</Button>
            <Button onClick={reservePart} disabled={!reservePecaId || saving}>Reservar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Conclude OS Modal */}
      <Dialog open={concludeModal} onOpenChange={setConcludeModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Concluir {selectedOS?.numero_os}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex gap-3">
              <button onClick={() => setConcludeResult('reparado')}
                className={`flex-1 py-3 rounded-xl text-sm font-bold border transition-all ${concludeResult === 'reparado' ? 'bg-success/10 text-success border-success/40' : 'text-muted-foreground border-border'}`}>
                ✓ Reparado
              </button>
              <button onClick={() => setConcludeResult('nao_reparado')}
                className={`flex-1 py-3 rounded-xl text-sm font-bold border transition-all ${concludeResult === 'nao_reparado' ? 'bg-destructive/10 text-destructive border-destructive/40' : 'text-muted-foreground border-border'}`}>
                ✕ Sem Viabilidade
              </button>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Solução / Notas</Label>
              <Textarea value={concludeSolucao} onChange={e => setConcludeSolucao(e.target.value)} placeholder="Descreva o que foi feito..." className="min-h-[80px]" />
            </div>
            {concludeResult === 'nao_reparado' && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-destructive/5 border border-destructive/20">
                <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                <p className="text-xs text-destructive">Item será enviado para <strong>desmontagem (IRREVERSÍVEL)</strong>. Peças reservadas serão devolvidas.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConcludeModal(false)}>Cancelar</Button>
            <Button onClick={concludeOS} variant={concludeResult === 'nao_reparado' ? 'destructive' : 'default'} disabled={saving}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Part Modal */}
      <Dialog open={!!addPartModal} onOpenChange={() => setAddPartModal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Registrar Peça Extraída</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Nome da Peça</Label>
              <Input value={newPartNome} onChange={e => setNewPartNome(e.target.value)} placeholder="Ex: Processador i5-9400" className="h-11" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">SKU</Label>
                <Input value={newPartSku} onChange={e => setNewPartSku(e.target.value)} placeholder="PCA-001" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Custo (R$)</Label>
                <Input type="number" value={newPartCusto} onChange={e => setNewPartCusto(e.target.value)} placeholder="0,00" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Qtd</Label>
                <Input type="number" min="1" value={newPartQtd} onChange={e => setNewPartQtd(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddPartModal(null)}>Cancelar</Button>
            <Button onClick={() => addPartModal && addExtractedPart(addPartModal)} disabled={!newPartNome || !newPartCusto || saving}>Registrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm conclude desmontagem */}
      <ConfirmDialog
        open={!!confirmConcluirDsm}
        onOpenChange={open => { if (!open) setConfirmConcluirDsm(null); }}
        title="Concluir Desmontagem"
        description="Isso é irreversível. Peças aprovadas já foram adicionadas ao estoque."
        confirmLabel="Concluir"
        onConfirm={() => confirmConcluirDsm && concludeDesmontagem(confirmConcluirDsm)}
      />

      {/* Nova OS Modal */}
      <Dialog open={newOsModal} onOpenChange={setNewOsModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Abrir Nova OS</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Aparelho / Item</Label>
              <Select value={newOsItemId} onValueChange={setNewOsItemId}>
                <SelectTrigger className="h-11"><SelectValue placeholder="Selecione o aparelho" /></SelectTrigger>
                <SelectContent>
                  {itensDisponiveis.map(i => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.marca} {i.modelo} ({i.sku_item})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Problema Relatado / Diagnóstico Inicial</Label>
              <Textarea value={newOsDiag} onChange={e => setNewOsDiag(e.target.value)} placeholder="Descreva os problemas apresentados pelo aparelho..." className="min-h-[100px]" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewOsModal(false)}>Cancelar</Button>
            <Button onClick={createOS} disabled={!newOsItemId || creatingOs} className="gap-2">
              <FileText className="h-4 w-4" /> Criar OS
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
