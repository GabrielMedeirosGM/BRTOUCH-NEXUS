import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, Shield, CreditCard, QrCode, FileText, CheckCircle2, Loader2, Package,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCarrinho } from '@/contexts/CarrinhoContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { fmtBRL } from '@/lib/supabase-helpers';

const TAXA_COMISSAO = 0.05;

type Step = 'identificacao' | 'endereco' | 'pagamento' | 'sucesso';

interface FormData {
  cpf_cnpj: string;
  nome: string;
  email: string;
  telefone: string;
  rua: string;
  numero: string;
  cep: string;
  cidade: string;
  uf: string;
}

export default function ClientCheckout() {
  const { itens, subtotal, clearCart, totalItens } = useCarrinho();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('identificacao');
  const [pagamento, setPagamento] = useState<'pix' | 'boleto' | 'cartao'>('pix');
  const [cupom, setCupom] = useState('');
  const [desconto, setDesconto] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [numeroPedido, setNumeroPedido] = useState('');
  const [form, setForm] = useState<FormData>({
    cpf_cnpj: '', nome: '', email: '', telefone: '',
    rua: '', numero: '', cep: '', cidade: '', uf: '',
  });

  const up = (field: keyof FormData, value: string) => setForm((p) => ({ ...p, [field]: value }));

  const frete = subtotal >= 500 ? 0 : 49.90;
  const total = subtotal + frete - desconto;
  const custoTotal = itens.reduce((s, i) => s + i.custo * i.quantidade, 0);
  const lucroBruto = total - custoTotal;
  const valorComissao = total * TAXA_COMISSAO;
  const lucroEmpresa = lucroBruto - valorComissao;

  const applyCupom = () => {
    if (cupom.toUpperCase() === 'BRTOUCH10') {
      setDesconto(subtotal * 0.1);
      toast({ title: 'Cupom aplicado!', description: '10% de desconto' });
    } else {
      toast({ title: 'Cupom inválido', variant: 'destructive' });
    }
  };

  const finalizarPedido = async () => {
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke('checkout', {
        body: {
          cliente_nome: form.nome || 'Cliente Anônimo',
          cliente_email: form.email || null,
          metodo_pagamento: pagamento,
          subtotal, frete, desconto, total,
          endereco_entrega: {
            rua: form.rua, numero: form.numero,
            cep: form.cep, cidade: form.cidade, uf: form.uf,
          },
          itens: itens.map((i) => ({
            produto_id: i.produto_id, nome: i.nome, sku: i.sku,
            preco_snapshot: i.preco_snapshot, custo: i.custo, quantidade: i.quantidade,
          })),
        },
      });
      if (error) throw new Error(error.message);
      if (!data?.ok) throw new Error(data?.erro || 'Erro ao finalizar pedido');

      setNumeroPedido(data.numero_pedido);
      setStep('sucesso');
      clearCart();
      toast({ title: 'Pedido criado!', description: `Número: ${data.numero_pedido}` });
    } catch (err: any) {
      toast({ title: 'Erro ao finalizar', description: err?.message || 'Tente novamente', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  if (itens.length === 0 && step !== 'sucesso') {
    return (
      <div className="px-4 md:px-6 py-16 md:py-20 text-center max-w-7xl mx-auto">
        <h1 className="text-xl md:text-2xl font-display font-bold text-foreground">Carrinho vazio</h1>
        <Link to="/produtos"><Button className="mt-4">Ver Produtos</Button></Link>
      </div>
    );
  }

  if (step === 'sucesso') {
    return (
      <div className="px-4 md:px-6 py-12 md:py-20 text-center max-w-lg mx-auto">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200 }} className="h-16 w-16 md:h-20 md:w-20 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-6">
          <CheckCircle2 className="h-8 w-8 md:h-10 md:w-10 text-success" />
        </motion.div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Pedido Confirmado!</h1>
        <p className="text-muted-foreground text-sm mt-2">Você receberá um e-mail com os detalhes.</p>
        <div className="bg-card rounded-xl md:rounded-2xl p-4 md:p-5 mt-6 text-left space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Pedido</span><span className="font-mono text-foreground">{numeroPedido}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span className="font-bold text-foreground">{fmtBRL(total)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Pagamento</span><span className="text-foreground capitalize">{pagamento}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Status</span><span className="text-warning font-semibold">Pendente</span></div>
        </div>
        <Link to="/"><Button className="mt-6 w-full h-12">Voltar à Loja</Button></Link>
      </div>
    );
  }

  const steps: { key: Step; label: string }[] = [
    { key: 'identificacao', label: 'Dados' },
    { key: 'endereco', label: 'Endereço' },
    { key: 'pagamento', label: 'Pagamento' },
  ];
  const currentIdx = steps.findIndex(s => s.key === step);

  return (
    <div className="px-4 md:px-6 py-6 md:py-8 max-w-6xl mx-auto">
      <Link to="/carrinho" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4 md:mb-6">
        <ChevronLeft className="h-4 w-4" /> Voltar ao carrinho
      </Link>

      <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground mb-4 md:mb-6">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 md:gap-8">
        {/* Left - Steps */}
        <div className="lg:col-span-3 space-y-4 md:space-y-6">
          {/* Step indicator */}
          <div className="flex gap-1.5 md:gap-2">
            {steps.map((s, i) => (
              <button
                key={s.key}
                onClick={() => i <= currentIdx && setStep(s.key)}
                className={`flex-1 py-2 md:py-2.5 rounded-lg text-[10px] md:text-xs font-semibold uppercase tracking-wider transition-all ${
                  i === currentIdx ? 'bg-primary text-primary-foreground' :
                  i < currentIdx ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'
                }`}
              >
                {i + 1}. {s.label}
              </button>
            ))}
          </div>

          {/* Identificação */}
          {step === 'identificacao' && (
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="bg-card rounded-xl md:rounded-2xl p-4 md:p-6 space-y-4">
              <h3 className="font-display font-bold text-foreground">Identificação</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">CNPJ / CPF</Label>
                  <Input value={form.cpf_cnpj} onChange={(e) => up('cpf_cnpj', e.target.value)} placeholder="00.000.000/0001-00" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">Nome</Label>
                  <Input value={form.nome} onChange={(e) => up('nome', e.target.value)} placeholder="Empresa LTDA" className="h-11" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">E-mail</Label>
                  <Input type="email" value={form.email} onChange={(e) => up('email', e.target.value)} placeholder="contato@empresa.com" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">Telefone</Label>
                  <Input value={form.telefone} onChange={(e) => up('telefone', e.target.value)} placeholder="(11) 99999-9999" className="h-11" />
                </div>
              </div>
              <Button onClick={() => setStep('endereco')} className="w-full h-12">Continuar</Button>
            </motion.div>
          )}

          {/* Endereço */}
          {step === 'endereco' && (
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="bg-card rounded-xl md:rounded-2xl p-4 md:p-6 space-y-4">
              <h3 className="font-display font-bold text-foreground">Endereço de Entrega</h3>
              <div className="grid grid-cols-3 gap-3 md:gap-4">
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">Rua</Label>
                  <Input value={form.rua} onChange={(e) => up('rua', e.target.value)} placeholder="Av. Paulista" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">Nº</Label>
                  <Input value={form.numero} onChange={(e) => up('numero', e.target.value)} placeholder="1000" className="h-11" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 md:gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">CEP</Label>
                  <Input value={form.cep} onChange={(e) => up('cep', e.target.value)} placeholder="01310-100" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">Cidade</Label>
                  <Input value={form.cidade} onChange={(e) => up('cidade', e.target.value)} placeholder="São Paulo" className="h-11" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">UF</Label>
                  <Input value={form.uf} onChange={(e) => up('uf', e.target.value)} placeholder="SP" className="h-11" />
                </div>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep('identificacao')} className="flex-1 h-11">Voltar</Button>
                <Button onClick={() => setStep('pagamento')} className="flex-1 h-11">Continuar</Button>
              </div>
            </motion.div>
          )}

          {/* Pagamento */}
          {step === 'pagamento' && (
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="bg-card rounded-xl md:rounded-2xl p-4 md:p-6 space-y-4">
              <h3 className="font-display font-bold text-foreground">Pagamento</h3>
              <div className="grid grid-cols-3 gap-2 md:gap-3">
                {([
                  { key: 'pix' as const, label: 'Pix', icon: QrCode },
                  { key: 'boleto' as const, label: 'Boleto', icon: FileText },
                  { key: 'cartao' as const, label: 'Cartão', icon: CreditCard },
                ]).map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    onClick={() => setPagamento(key)}
                    className={`flex flex-col items-center gap-1.5 md:gap-2 py-3 md:py-4 rounded-xl border transition-all ${
                      pagamento === key ? 'bg-primary/10 border-primary/40 text-primary' : 'border-border text-muted-foreground hover:border-muted-foreground/40'
                    }`}
                  >
                    <Icon className="h-5 w-5 md:h-6 md:w-6" />
                    <span className="text-[10px] md:text-xs font-semibold">{label}</span>
                  </button>
                ))}
              </div>

              {pagamento === 'pix' && (
                <div className="bg-muted/50 rounded-xl p-3 md:p-4 text-center">
                  <p className="text-xs md:text-sm text-muted-foreground">QR Code gerado após confirmação</p>
                  <p className="text-[10px] md:text-xs text-success font-semibold mt-1">5% de desconto no Pix</p>
                </div>
              )}

              <div className="flex items-center gap-2 p-2.5 md:p-3 rounded-xl bg-success/5 border border-success/20">
                <Shield className="h-4 w-4 text-success shrink-0" />
                <p className="text-[10px] md:text-xs text-muted-foreground">Ambiente seguro · Dados criptografados</p>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep('endereco')} className="flex-1 h-11">Voltar</Button>
                <Button onClick={finalizarPedido} disabled={submitting} className="flex-1 h-12 gap-2 text-xs md:text-sm font-bold uppercase tracking-wider">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {submitting ? 'Processando...' : 'Finalizar'}
                </Button>
              </div>
            </motion.div>
          )}
        </div>

        {/* Right - Summary (collapsible on mobile) */}
        <div className="lg:col-span-2 order-first lg:order-last">
          <div className="bg-card rounded-xl md:rounded-2xl p-4 md:p-5 lg:sticky lg:top-20 space-y-4">
            <h3 className="font-display font-bold text-foreground">Resumo ({totalItens} itens)</h3>

            <div className="space-y-2 max-h-32 md:max-h-48 overflow-y-auto">
              {itens.map((item) => (
                <div key={item.produto_id} className="flex items-center gap-2 md:gap-3 text-sm">
                  <div className="h-8 w-8 md:h-10 md:w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <Package className="h-3 w-3 md:h-4 md:w-4 text-muted-foreground/30" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-foreground text-[10px] md:text-xs font-medium truncate">{item.nome}</p>
                    <p className="text-[9px] md:text-[10px] text-muted-foreground">{item.quantidade}x {fmtBRL(item.preco_snapshot)}</p>
                  </div>
                  <span className="text-[10px] md:text-xs font-semibold text-foreground">{fmtBRL(item.preco_snapshot * item.quantidade)}</span>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <Input value={cupom} onChange={(e) => setCupom(e.target.value)} placeholder="Cupom" className="flex-1 h-9 text-xs" />
              <Button variant="outline" size="sm" onClick={applyCupom} className="h-9 text-xs">Aplicar</Button>
            </div>

            <div className="space-y-1.5 text-sm border-t border-border pt-3">
              <div className="flex justify-between text-xs md:text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-foreground">{fmtBRL(subtotal)}</span>
              </div>
              <div className="flex justify-between text-xs md:text-sm">
                <span className="text-muted-foreground">Frete</span>
                <span className={frete === 0 ? 'text-success font-semibold' : 'text-foreground'}>{frete === 0 ? 'Grátis' : fmtBRL(frete)}</span>
              </div>
              {desconto > 0 && (
                <div className="flex justify-between text-xs md:text-sm">
                  <span className="text-success">Desconto</span>
                  <span className="text-success font-semibold">-{fmtBRL(desconto)}</span>
                </div>
              )}
              <div className="border-t border-border pt-2 flex justify-between">
                <span className="font-bold text-foreground text-sm">Total</span>
                <span className="font-display font-bold text-lg md:text-xl text-foreground">{fmtBRL(total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
