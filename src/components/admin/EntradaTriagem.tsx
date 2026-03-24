import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Package, Cpu, Monitor, Printer, Tablet, Plus, ClipboardCheck,
  ChevronRight, CheckCircle2, Zap, RefreshCw, HelpCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { calcularScoreReal, fmtBRL, criarMovimentacao } from '@/lib/supabase-helpers';
import { getRecomendacaoConfig } from '@/lib/decisionEngine';
import EmptyState from '@/components/EmptyState';

type CategoriaItem = 'cpu' | 'monitor' | 'impressora' | 'totem' | 'periferico' | 'outro';
type EstadoEntrada = 'funcional' | 'defeito_leve' | 'defeito_grave' | 'desconhecido';
type View = 'list' | 'entry' | 'triage';

const categoriaIcons: Record<string, React.ElementType> = {
  cpu: Cpu, monitor: Monitor, impressora: Printer, totem: Tablet, periferico: Package, outro: HelpCircle,
};

const estadoColors: Record<string, string> = {
  funcional: 'bg-success/10 text-success',
  defeito_leve: 'bg-warning/10 text-warning',
  defeito_grave: 'bg-destructive/10 text-destructive',
  desconhecido: 'bg-muted text-muted-foreground',
};

const TRIAGE_CHECKLISTS: Record<string, { id: string; label: string; descricao: string }[]> = {
  cpu: [
    { id: 'liga', label: 'Liga normalmente', descricao: 'Fonte ok, LED acende, cooler gira' },
    { id: 'post', label: 'POST ok', descricao: 'BIOS inicializa sem erros' },
    { id: 'ram', label: 'RAM detectada', descricao: 'Memória reconhecida pelo sistema' },
    { id: 'ssd', label: 'SSD / HD ok', descricao: 'Disco detectado e sem erros SMART' },
    { id: 'fisico', label: 'Sem dano físico', descricao: 'Gabinete, portas e conectores ok' },
  ],
  monitor: [
    { id: 'liga', label: 'Liga normalmente', descricao: 'LED de power acende' },
    { id: 'pixels', label: 'Sem pixels mortos', descricao: 'Tela uniforme sem falhas' },
    { id: 'touch', label: 'Touch funcional', descricao: 'Toque responde em toda a superfície' },
    { id: 'portas', label: 'Portas ok', descricao: 'HDMI, VGA, USB funcionais' },
    { id: 'fisico', label: 'Sem riscos/trincas', descricao: 'Vidro e moldura intactos' },
  ],
  impressora: [
    { id: 'imprime', label: 'Imprime corretamente', descricao: 'Teste de impressão ok' },
    { id: 'guilhotina', label: 'Guilhotina ok', descricao: 'Corte automático funcional' },
    { id: 'cabeca', label: 'Cabeça limpa', descricao: 'Sem falhas de impressão' },
    { id: 'conecta', label: 'Conectividade ok', descricao: 'USB/Serial/Ethernet funcional' },
    { id: 'atolamento', label: 'Sem atolamento', descricao: 'Papel passa sem problemas' },
  ],
  totem: [
    { id: 'liga', label: 'Liga normalmente', descricao: 'Sistema inicializa' },
    { id: 'touch', label: 'Touch funcional', descricao: 'Toque responde em toda a tela' },
    { id: 'usb', label: 'Portas USB ok', descricao: 'Todas as portas funcionais' },
    { id: 'sistema', label: 'Sistema carrega', descricao: 'OS inicializa sem erros' },
    { id: 'fisico', label: 'Sem dano externo', descricao: 'Estrutura, vidro e acabamento ok' },
  ],
  periferico: [
    { id: 'funciona', label: 'Funciona', descricao: 'Teste básico de funcionamento' },
    { id: 'conecta', label: 'Conecta corretamente', descricao: 'Cabos e portas ok' },
    { id: 'fisico', label: 'Sem dano físico', descricao: 'Aparência geral ok' },
  ],
  outro: [
    { id: 'funciona', label: 'Funciona', descricao: 'Teste básico de funcionamento' },
    { id: 'fisico', label: 'Sem dano físico', descricao: 'Aparência geral ok' },
  ],
};

export default function EntradaTriagem() {
  const { toast } = useToast();
  const { profile } = useAuth();
  const empresaId = profile?.empresa_id;

  const [view, setView] = useState<View>('list');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [itens, setItens] = useState<any[]>([]);
  const [triageItem, setTriageItem] = useState<any | null>(null);

  // Entry form
  const [entryStep, setEntryStep] = useState(1);
  const [entryForm, setEntryForm] = useState({
    categoria: '' as CategoriaItem | '',
    tipo_entrada: 'unidade' as 'unidade' | 'lote',
    marca: '', modelo: '', custo_aquisicao: '',
    estado_entrada: '' as EstadoEntrada | '',
    fornecedor: '', lote_qtd: '1', notas: '',
  });

  // Triage
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [triageOverride, setTriageOverride] = useState(false);
  const [overrideMotivo, setOverrideMotivo] = useState('');
  const [overrideDecisao, setOverrideDecisao] = useState('');

  const loadItens = useCallback(async () => {
    if (!empresaId) return;
    setLoading(true);
    const { data, error } = await supabase.from('itens')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) toast({ title: 'Erro ao carregar itens', variant: 'destructive' });
    setItens(data || []);
    setLoading(false);
  }, [empresaId]);

  useEffect(() => { loadItens(); }, [loadItens]);

  // ── Create item ──
  const handleAddItem = async () => {
    if (!entryForm.categoria || !entryForm.marca || !entryForm.modelo || !entryForm.custo_aquisicao || !entryForm.estado_entrada || !empresaId) return;
    setSaving(true);
    const qty = entryForm.tipo_entrada === 'lote' ? parseInt(entryForm.lote_qtd) || 1 : 1;
    const prefix = entryForm.categoria.toUpperCase().slice(0, 3);
    const ts = Date.now();

    let loteId: string | null = null;
    if (entryForm.tipo_entrada === 'lote') {
      const { data: lote } = await supabase.from('lotes').insert({
        empresa_id: empresaId,
        quantidade_total: qty,
        custo_total: parseFloat(entryForm.custo_aquisicao) * qty,
        fornecedor: entryForm.fornecedor || null,
        notas: entryForm.notas || null,
      }).select('id').single();
      loteId = lote?.id || null;
    }

    const items = Array.from({ length: qty }, (_, i) => ({
      empresa_id: empresaId,
      sku_item: `${prefix}-${ts}${i}`,
      categoria: entryForm.categoria as CategoriaItem,
      marca: entryForm.marca,
      modelo: entryForm.modelo,
      custo_aquisicao: parseFloat(entryForm.custo_aquisicao),
      estado_entrada: entryForm.estado_entrada as EstadoEntrada,
      tipo_entrada: entryForm.tipo_entrada,
      fornecedor: entryForm.fornecedor || null,
      lote_id: loteId,
    }));

    const { error } = await supabase.from('itens').insert(items);
    if (error) { toast({ title: 'Erro ao cadastrar', description: error.message, variant: 'destructive' }); }
    else { toast({ title: `${qty} item(ns) cadastrado(s)` }); }

    setEntryForm({ categoria: '', tipo_entrada: 'unidade', marca: '', modelo: '', custo_aquisicao: '', estado_entrada: '', fornecedor: '', lote_qtd: '1', notas: '' });
    setEntryStep(1);
    setView('list');
    await loadItens();
    setSaving(false);
  };

  // ── Triage ──
  const startTriage = (item: any) => {
    setTriageItem(item);
    setCheckedItems({});
    setTriageOverride(false);
    setOverrideMotivo('');
    setOverrideDecisao('');
    setView('triage');
  };

  const checklist = triageItem ? (TRIAGE_CHECKLISTS[triageItem.categoria] || TRIAGE_CHECKLISTS.outro) : [];
  const totalChecks = checklist.length;
  const passedChecks = Object.values(checkedItems).filter(Boolean).length;
  const passRate = totalChecks > 0 ? passedChecks / totalChecks : 0;

  const triageScore = triageItem
    ? calcularScoreReal(
        triageItem.custo_aquisicao * (1 + passRate * 1.5),
        triageItem.custo_aquisicao,
        passRate < 0.5 ? triageItem.custo_aquisicao * 0.3 : 0,
        0,
      )
    : null;

  const confirmTriage = async () => {
    if (!triageItem || !triageScore || !empresaId) return;
    setSaving(true);
    const rec = triageOverride && overrideDecisao ? overrideDecisao : triageScore.recomendacao;

    let newEstado: string;
    if (rec === 'vender' || rec === 'promover') newEstado = 'funcional';
    else if (rec === 'reparar' || rec === 'ajustar_preco') newEstado = 'em_reparo';
    else newEstado = 'desmontado';

    // Update item
    await supabase.from('itens').update({
      estado_atual: newEstado as any,
      triagem_concluida: true,
      notas_triagem: `Score: ${triageScore.score} | Rec: ${rec} | Checks: ${passedChecks}/${totalChecks}${triageOverride ? ` | Override: ${overrideDecisao} - ${overrideMotivo}` : ''}`,
    }).eq('id', triageItem.id);

    // Register decision
    await supabase.from('decisoes_produto').insert({
      empresa_id: empresaId,
      item_id: triageItem.id,
      score: triageScore.score,
      recomendacao: triageScore.recomendacao as any,
      recomendacao_override: triageOverride ? (overrideDecisao as any) : null,
      motivo_override: triageOverride ? overrideMotivo : null,
      decidido_por: profile?.user_id || null,
    });

    // If funcional → auto-create product linked to item (inherits lote)
    if (newEstado === 'funcional') {
      const precoSugerido = triageItem.custo_aquisicao * (1 + passRate * 1.5);
      const { data: prod } = await supabase.from('produtos').insert({
        empresa_id: empresaId,
        nome: `${triageItem.marca} ${triageItem.modelo}`,
        sku: triageItem.sku_item,
        preco: parseFloat(precoSugerido.toFixed(2)),
        custo: triageItem.custo_aquisicao,
        custo_reparo: 0,
        estado: 'funcional' as any,
        item_id: triageItem.id,
        score: triageScore.score,
        recomendacao: rec as any,
        ativo: true,
        destaque: triageScore.score >= 8,
      }).select('id').single();

      // Create estoque record for the product
      if (prod) {
        await supabase.from('estoque').insert({
          empresa_id: empresaId,
          produto_id: prod.id,
          qtd_atual: 1,
        });
        await criarMovimentacao({
          empresa_id: empresaId,
          entidade_tipo: 'produto',
          entidade_id: prod.id,
          tipo: 'entrada',
          quantidade: 1,
          motivo: `Entrada via triagem - ${triageItem.marca} ${triageItem.modelo}`,
          referencia_tipo: 'entrada_lote',
          usuario_id: profile?.user_id,
        });
      }
    }

    // If desmontado → create desmontagem
    if (newEstado === 'desmontado') {
      await supabase.from('desmontagens').insert({
        empresa_id: empresaId,
        item_id: triageItem.id,
        responsavel_id: profile?.user_id || null,
        notas: 'Criada via triagem',
      });
    }

    // If em_reparo → create OS
    if (newEstado === 'em_reparo') {
      await supabase.from('ordens_servico').insert({
        empresa_id: empresaId,
        item_id: triageItem.id,
        numero_os: `OS-${Date.now()}`,
        tecnico_id: profile?.user_id || null,
      });
    }

    // Log
    await supabase.from('logs_acesso').insert({
      usuario_id: profile?.user_id || null,
      empresa_id: empresaId,
      acao: 'TRIAGEM_CONCLUIDA',
      detalhes: { item_id: triageItem.id, score: triageScore.score, recomendacao: rec, override: triageOverride },
    });

    toast({ title: 'Triagem concluída', description: `Recomendação: ${rec}` });
    setView('list');
    setTriageItem(null);
    await loadItens();
    setSaving(false);
  };

  const pendingTriage = itens.filter(it => it.estado_atual === 'em_triagem');
  const completedTriage = itens.filter(it => it.triagem_concluida);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      </div>
    );
  }

  // ── LIST ──
  if (view === 'list') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            <h2 className="font-display font-bold text-lg text-foreground">Entrada & Triagem</h2>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={loadItens} className="gap-1">
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button onClick={() => { setEntryStep(1); setView('entry'); }} className="gap-2 h-11">
              <Plus className="h-4 w-4" /> Novo Item
            </Button>
          </div>
        </div>

        {pendingTriage.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Aguardando Triagem ({pendingTriage.length})</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingTriage.map(item => {
                const Icon = categoriaIcons[item.categoria] || Package;
                return (
                  <motion.div key={item.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    className="bg-card rounded-xl p-4 flex items-center gap-3 border border-warning/30">
                    <div className="h-10 w-10 rounded-xl bg-warning/10 flex items-center justify-center shrink-0">
                      <Icon className="h-5 w-5 text-warning" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{item.marca} {item.modelo}</p>
                      <p className="text-xs text-muted-foreground">{item.sku_item}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${estadoColors[item.estado_entrada] || estadoColors.desconhecido}`}>
                      {(item.estado_entrada || '').replace('_', ' ')}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => startTriage(item)} className="gap-1 shrink-0 h-9">
                      Triar <ChevronRight className="h-3 w-3" />
                    </Button>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {pendingTriage.length === 0 && completedTriage.length === 0 && (
          <EmptyState icon={Package} title="Nenhum item cadastrado" description="Cadastre o primeiro item para iniciar a triagem." />
        )}

        {completedTriage.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Triagem Concluída ({completedTriage.length})</h3>
            <div className="bg-card rounded-xl overflow-hidden border border-border">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Item</th>
                      <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Categoria</th>
                      <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Estado</th>
                      <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Destino</th>
                    </tr>
                  </thead>
                  <tbody>
                    {completedTriage.slice(0, 20).map(item => {
                      const ec = item.estado_atual === 'funcional' ? 'bg-success/10 text-success' :
                        item.estado_atual === 'em_reparo' ? 'bg-warning/10 text-warning' :
                        item.estado_atual === 'desmontado' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground';
                      const destino = item.estado_atual === 'funcional' ? 'Catálogo' :
                        item.estado_atual === 'em_reparo' ? 'OS Aberta' :
                        item.estado_atual === 'desmontado' ? 'Desmontagem' : '—';
                      return (
                        <tr key={item.id} className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="text-sm font-medium text-foreground">{item.marca} {item.modelo}</div>
                            <div className="text-xs text-muted-foreground">{item.sku_item}</div>
                          </td>
                          <td className="px-4 py-3 text-sm text-foreground capitalize">{item.categoria}</td>
                          <td className="px-4 py-3"><span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${ec}`}>{(item.estado_atual || '').replace('_', ' ')}</span></td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{destino}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── ENTRY (stepper) ──
  if (view === 'entry') {
    return (
      <div className="space-y-6 max-w-xl">
        <div className="flex items-center gap-2">
          <Package className="h-5 w-5 text-primary" />
          <h2 className="font-display font-bold text-lg text-foreground">Cadastrar Novo Item</h2>
          <span className="ml-auto text-xs text-muted-foreground font-bold">Passo {entryStep}/3</span>
        </div>

        {/* Progress */}
        <div className="flex gap-2">
          {[1, 2, 3].map(s => (
            <div key={s} className={`h-1.5 flex-1 rounded-full transition-all ${entryStep >= s ? 'bg-primary' : 'bg-muted'}`} />
          ))}
        </div>

        <div className="bg-card rounded-xl p-5 md:p-6 space-y-5 border border-border">
          {entryStep === 1 && (
            <>
              <div className="flex gap-3">
                {(['unidade', 'lote'] as const).map(tipo => (
                  <button key={tipo} onClick={() => setEntryForm(f => ({ ...f, tipo_entrada: tipo }))}
                    className={`flex-1 py-3 rounded-xl text-sm font-bold uppercase tracking-wider border transition-all ${
                      entryForm.tipo_entrada === tipo ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-muted-foreground border-border'
                    }`}>{tipo}</button>
                ))}
              </div>
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Categoria</Label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {(['cpu', 'monitor', 'impressora', 'totem', 'periferico', 'outro'] as CategoriaItem[]).map(cat => {
                  const Icon = categoriaIcons[cat] || Package;
                  return (
                    <button key={cat} onClick={() => setEntryForm(f => ({ ...f, categoria: cat }))}
                      className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border text-xs font-medium capitalize transition-all ${
                        entryForm.categoria === cat ? 'bg-primary/10 text-primary border-primary/40' : 'text-muted-foreground border-border'
                      }`}><Icon className="h-5 w-5" />{cat}</button>
                  );
                })}
              </div>
              <Button onClick={() => entryForm.categoria && setEntryStep(2)} disabled={!entryForm.categoria} className="w-full h-11 gap-2">
                Próximo <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          )}

          {entryStep === 2 && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Marca</Label>
                  <Input value={entryForm.marca} onChange={e => setEntryForm(f => ({ ...f, marca: e.target.value }))} placeholder="Ex: ELO" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Modelo</Label>
                  <Input value={entryForm.modelo} onChange={e => setEntryForm(f => ({ ...f, modelo: e.target.value }))} placeholder="Ex: 1509L" className="h-11" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Custo Aquisição (R$)</Label>
                  <Input type="number" value={entryForm.custo_aquisicao} onChange={e => setEntryForm(f => ({ ...f, custo_aquisicao: e.target.value }))} placeholder="0,00" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Estado de Entrada</Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['funcional', 'defeito_leve', 'defeito_grave', 'desconhecido'] as EstadoEntrada[]).map(est => (
                      <button key={est} onClick={() => setEntryForm(f => ({ ...f, estado_entrada: est }))}
                        className={`px-2 py-2 rounded-lg text-[11px] font-bold capitalize border transition-all ${
                          entryForm.estado_entrada === est ? `${estadoColors[est]} border-current` : 'text-muted-foreground border-border'
                        }`}>{est.replace('_', ' ')}</button>
                    ))}
                  </div>
                </div>
              </div>
              {entryForm.tipo_entrada === 'lote' && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">Quantidade</Label>
                    <Input type="number" min="1" value={entryForm.lote_qtd} onChange={e => setEntryForm(f => ({ ...f, lote_qtd: e.target.value }))} className="h-11" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">Fornecedor</Label>
                    <Input value={entryForm.fornecedor} onChange={e => setEntryForm(f => ({ ...f, fornecedor: e.target.value }))} className="h-11" />
                  </div>
                </div>
              )}
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setEntryStep(1)} className="flex-1 h-11">Voltar</Button>
                <Button onClick={() => entryForm.marca && entryForm.modelo && entryForm.custo_aquisicao && entryForm.estado_entrada && setEntryStep(3)}
                  disabled={!entryForm.marca || !entryForm.modelo || !entryForm.custo_aquisicao || !entryForm.estado_entrada}
                  className="flex-1 h-11 gap-2">Próximo <ChevronRight className="h-4 w-4" /></Button>
              </div>
            </>
          )}

          {entryStep === 3 && (
            <>
              <h3 className="font-display font-bold text-foreground">Confirmar Cadastro</h3>
              <div className="bg-muted/50 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Tipo</span><span className="font-bold text-foreground capitalize">{entryForm.tipo_entrada}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Categoria</span><span className="font-bold text-foreground capitalize">{entryForm.categoria}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Marca / Modelo</span><span className="font-bold text-foreground">{entryForm.marca} {entryForm.modelo}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Custo</span><span className="font-bold text-foreground">{fmtBRL(parseFloat(entryForm.custo_aquisicao) || 0)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Estado</span><span className={`font-bold capitalize ${estadoColors[entryForm.estado_entrada] || ''}`}>{(entryForm.estado_entrada || '').replace('_', ' ')}</span></div>
                {entryForm.tipo_entrada === 'lote' && (
                  <div className="flex justify-between"><span className="text-muted-foreground">Quantidade</span><span className="font-bold text-foreground">{entryForm.lote_qtd} unidades</span></div>
                )}
                <div className="flex justify-between"><span className="text-muted-foreground">SKU</span><span className="font-bold text-muted-foreground font-mono">{entryForm.categoria?.toUpperCase().slice(0, 3)}-{Date.now()}</span></div>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setEntryStep(2)} className="flex-1 h-11">Voltar</Button>
                <Button onClick={handleAddItem} disabled={saving} className="flex-1 h-11 gap-2">
                  <Plus className="h-4 w-4" /> Cadastrar {entryForm.tipo_entrada === 'lote' ? `${entryForm.lote_qtd} Itens` : 'Item'}
                </Button>
              </div>
            </>
          )}
        </div>

        <Button variant="ghost" onClick={() => { setView('list'); setEntryStep(1); }} className="text-muted-foreground">← Voltar para lista</Button>
      </div>
    );
  }

  // ── TRIAGE ──
  if (view === 'triage' && triageItem) {
    const cfg = triageScore ? getRecomendacaoConfig(triageScore.recomendacao) : null;
    const Icon = categoriaIcons[triageItem.categoria] || Package;

    return (
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-primary" />
          <h2 className="font-display font-bold text-lg text-foreground">Triagem de Item</h2>
        </div>

        <div className="bg-card rounded-xl p-4 flex items-center gap-4 border border-border">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-foreground">{triageItem.marca} {triageItem.modelo}</p>
            <p className="text-sm text-muted-foreground">{triageItem.sku_item} · Custo: {fmtBRL(Number(triageItem.custo_aquisicao))}</p>
          </div>
        </div>

        {/* Checklist */}
        <div className="bg-card rounded-xl p-5 space-y-4 border border-border">
          <h3 className="font-display font-bold text-foreground text-sm uppercase tracking-wider">
            Checklist — {triageItem.categoria}
          </h3>
          <div className="space-y-3">
            {checklist.map(check => (
              <label key={check.id}
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  checkedItems[check.id] ? 'border-success/40 bg-success/5' : 'border-border hover:border-muted-foreground/30'
                }`}>
                <Checkbox checked={!!checkedItems[check.id]}
                  onCheckedChange={v => setCheckedItems(prev => ({ ...prev, [check.id]: !!v }))} className="mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-foreground">{check.label}</p>
                  <p className="text-xs text-muted-foreground">{check.descricao}</p>
                </div>
              </label>
            ))}
          </div>

          <div className="flex items-center gap-3 pt-2">
            <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${passRate * 100}%` }} />
            </div>
            <span className="text-xs font-bold text-muted-foreground">{passedChecks}/{totalChecks}</span>
          </div>
        </div>

        {/* Score result */}
        {triageScore && cfg && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-card rounded-xl p-5 border border-border space-y-4">
            <div className="flex items-center gap-4">
              <div className={`h-14 w-14 rounded-2xl ${cfg.bgColor} flex items-center justify-center`}>
                <Zap className={`h-7 w-7 ${cfg.color}`} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Score Calculado</p>
                <p className="text-3xl font-display font-bold text-foreground">{triageScore.score}</p>
              </div>
              <div className={`ml-auto px-4 py-2 rounded-xl ${cfg.bgColor}`}>
                <p className={`text-sm font-bold ${cfg.color} uppercase`}>{cfg.label}</p>
              </div>
            </div>

            {/* Override */}
            <div className="pt-3 border-t border-border">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={triageOverride} onCheckedChange={v => setTriageOverride(!!v)} />
                <span className="text-sm text-muted-foreground">Alterar decisão (override)</span>
              </label>
              {triageOverride && (
                <div className="mt-3 space-y-3">
                  <Select value={overrideDecisao} onValueChange={setOverrideDecisao}>
                    <SelectTrigger className="h-11"><SelectValue placeholder="Nova decisão" /></SelectTrigger>
                    <SelectContent>
                      {['vender', 'promover', 'reparar', 'ajustar_preco', 'desmontar'].map(d => (
                        <SelectItem key={d} value={d}>{d.replace('_', ' ')}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Textarea value={overrideMotivo} onChange={e => setOverrideMotivo(e.target.value)} placeholder="Justificativa do override..." className="min-h-[60px]" />
                </div>
              )}
            </div>

            <Button onClick={confirmTriage} disabled={saving || (triageOverride && (!overrideDecisao || !overrideMotivo))} className="w-full h-12 gap-2 text-base">
              <CheckCircle2 className="h-5 w-5" /> Confirmar Triagem
            </Button>
          </motion.div>
        )}

        <Button variant="ghost" onClick={() => { setView('list'); setTriageItem(null); }} className="text-muted-foreground">← Voltar para lista</Button>
      </div>
    );
  }

  return null;
}
