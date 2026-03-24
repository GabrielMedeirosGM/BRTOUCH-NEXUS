import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Helper: generate random Brazilian names
const firstNames = ['Carlos','Ana','João','Maria','Lucas','Fernanda','Pedro','Juliana','Rafael','Camila','Bruno','Larissa','Diego','Patrícia','Thiago','Amanda','Guilherme','Vanessa','Felipe','Beatriz','Eduardo','Mariana','Gabriel','Letícia','Rodrigo','Aline','Mateus','Priscila','Vinícius','Natália','Renato','Isabela','Leandro','Carolina','Daniel','Michele','Marcelo','Tatiane','André','Simone','Gustavo','Raquel','Ricardo','Cristiane','Alexandre','Bianca','Fabio','Daniela','Roberto','Sabrina'];
const lastNames = ['Silva','Santos','Oliveira','Souza','Rodrigues','Ferreira','Alves','Pereira','Lima','Gomes','Costa','Ribeiro','Martins','Carvalho','Araújo','Melo','Barbosa','Rocha','Dias','Nascimento','Andrade','Moreira','Nunes','Marques','Machado','Mendes','Freitas','Cardoso','Ramos','Gonçalves'];

function randName() {
  return `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;
}
function randEmail(prefix: string, i: number) {
  return `${prefix}${i}@brtouch.com.br`;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // 1. Empresa
    const { data: empresa, error: empErr } = await supabase
      .from('empresas')
      .upsert({ nome: 'BR Touch Ltda', cnpj: '12.345.678/0001-90', taxa_comissao: 15.00 }, { onConflict: 'cnpj' })
      .select().single();
    if (empErr) throw new Error(`Empresa: ${empErr.message}`);
    const empresaId = empresa.id;

    // 2. List existing users
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const existingMap = new Map((existingUsers?.users || []).map(u => [u.email!, u.id]));

    async function ensureUser(email: string, pass: string, nome: string, tipo: string, withEmpresa = true) {
      let userId = existingMap.get(email);
      if (!userId) {
        const { data, error } = await supabase.auth.admin.createUser({
          email, password: pass, email_confirm: true,
          user_metadata: { nome },
        });
        if (error) { console.error(`User ${email}: ${error.message}`); return null; }
        userId = data.user.id;
      }
      await supabase.from('profiles').update({
        empresa_id: withEmpresa ? empresaId : null, nome, tipo_usuario: tipo
      }).eq('user_id', userId);
      await supabase.from('user_roles').upsert({ user_id: userId, role: tipo }, { onConflict: 'user_id,role' });
      return userId;
    }

    // 3. Create 5 admins
    const admins = [
      { email: 'admin@brtouch.com.br', pass: 'admin123', nome: 'Carlos Admin' },
      { email: 'admin2@brtouch.com.br', pass: 'admin123', nome: 'Fernanda Diretora' },
      { email: 'admin3@brtouch.com.br', pass: 'admin123', nome: 'Pedro Gerente' },
      { email: 'admin4@brtouch.com.br', pass: 'admin123', nome: 'Juliana Supervisora' },
      { email: 'admin5@brtouch.com.br', pass: 'admin123', nome: 'Rafael Coordenador' },
    ];
    for (const a of admins) await ensureUser(a.email, a.pass, a.nome, 'admin');

    // 4. Create 8 technicians
    const tecnicos = [
      'João Eletricista', 'Bruno Mecânico', 'Diego Hardware', 'Thiago Soldador',
      'Leandro Touch', 'Gustavo CNC', 'André Firmware', 'Mateus Eletrônica',
    ];
    for (let i = 0; i < tecnicos.length; i++) {
      await ensureUser(`tecnico${i + 1}@brtouch.com.br`, 'tecnico123', tecnicos[i], 'tecnico');
    }

    // 5. Create 5 operators
    for (let i = 1; i <= 5; i++) {
      await ensureUser(`operador${i}@brtouch.com.br`, 'operador123', randName(), 'operador');
    }

    // 6. Create dev
    await ensureUser('dev@brtouch.com.br', 'dev123', 'Lucas Dev', 'dev', false);

    // 7. Create 200 clients (batched)
    const clientBatchSize = 20;
    for (let batch = 0; batch < 10; batch++) {
      const promises = [];
      for (let j = 0; j < clientBatchSize; j++) {
        const idx = batch * clientBatchSize + j + 1;
        promises.push(ensureUser(randEmail('cliente', idx), 'cliente123', randName(), 'cliente'));
      }
      await Promise.all(promises);
    }

    // 8. Categories
    const categorias = [
      { empresa_id: empresaId, nome: 'Impressoras', slug: 'impressoras', descricao: 'Impressoras térmicas e de cupom' },
      { empresa_id: empresaId, nome: 'Monitores', slug: 'monitores', descricao: 'Monitores touch e convencionais' },
      { empresa_id: empresaId, nome: 'CPUs', slug: 'cpus', descricao: 'Computadores e mini PCs' },
      { empresa_id: empresaId, nome: 'Totens', slug: 'totens', descricao: 'Totens de autoatendimento' },
      { empresa_id: empresaId, nome: 'Periféricos', slug: 'perifericos', descricao: 'Leitores, teclados, cabos' },
    ];
    const { data: cats } = await supabase
      .from('categorias')
      .upsert(categorias, { onConflict: 'empresa_id,slug' })
      .select();
    const catMap: Record<string, string> = {};
    if (cats) for (const c of cats) catMap[c.slug] = c.id;

    // 9. Create 10 Lotes
    const fornecedores = ['TechParts Distribuição', 'Global Hardware Ltda', 'InfoSupply Brasil', 'MegaComp Importadora', 'SilverTech Trading'];
    const lotesData = [];
    for (let i = 0; i < 10; i++) {
      lotesData.push({
        empresa_id: empresaId,
        fornecedor: fornecedores[i % fornecedores.length],
        quantidade_total: Math.floor(Math.random() * 50) + 10,
        custo_total: Math.floor(Math.random() * 50000) + 5000,
        notas: `Lote #${i + 1} - ${['Importação direta', 'Compra local', 'Liquidação fornecedor', 'Parceria estratégica', 'Leilão industrial'][i % 5]}`,
      });
    }
    const { data: lotes } = await supabase.from('lotes').upsert(lotesData, { onConflict: 'id' }).select();
    const loteIds = lotes?.map(l => l.id) || [];

    // 10. Products + Stock (20 products, some linked to lotes)
    const produtos = [
      { nome: 'Impressora Elgin i9', sku: 'IMP-ELGIN-I9', preco: 899.90, custo: 450, custo_reparo: 0, categoria: 'impressoras', estado: 'funcional', destaque: true },
      { nome: 'Impressora Bematech MP-4200', sku: 'IMP-BEMA-4200', preco: 749.90, custo: 380, custo_reparo: 50, categoria: 'impressoras', estado: 'reparado', destaque: false },
      { nome: 'Impressora Daruma DR800', sku: 'IMP-DAR-800', preco: 680, custo: 290, custo_reparo: 30, categoria: 'impressoras', estado: 'funcional', destaque: false },
      { nome: 'Monitor Touch 15" Bematech', sku: 'MON-BEMA-15T', preco: 1299.90, custo: 700, custo_reparo: 0, categoria: 'monitores', estado: 'funcional', destaque: true },
      { nome: 'Monitor Touch 17" ELO', sku: 'MON-ELO-17T', preco: 1899.90, custo: 1100, custo_reparo: 80, categoria: 'monitores', estado: 'reparado', destaque: false },
      { nome: 'Monitor 21" IPS Touch', sku: 'MON-IPS-21T', preco: 2490, custo: 1300, custo_reparo: 0, categoria: 'monitores', estado: 'funcional', destaque: true },
      { nome: 'Mini PC Intel NUC i5', sku: 'CPU-NUC-I5', preco: 1599.90, custo: 900, custo_reparo: 0, categoria: 'cpus', estado: 'funcional', destaque: true },
      { nome: 'CPU Dell Optiplex 3080', sku: 'CPU-DELL-3080', preco: 1199.90, custo: 650, custo_reparo: 120, categoria: 'cpus', estado: 'reparado', destaque: false },
      { nome: 'CPU Lenovo ThinkCentre M70q', sku: 'CPU-LEN-M70Q', preco: 1850, custo: 980, custo_reparo: 0, categoria: 'cpus', estado: 'funcional', destaque: false },
      { nome: 'Totem 22" Kiosk Pro', sku: 'TOT-KIOSK-22', preco: 4499.90, custo: 2800, custo_reparo: 0, categoria: 'totens', estado: 'funcional', destaque: true },
      { nome: 'Totem Slim 15" Indoor', sku: 'TOT-SLIM-15', preco: 3200, custo: 1800, custo_reparo: 0, categoria: 'totens', estado: 'funcional', destaque: false },
      { nome: 'Totem Outdoor 32" IP65', sku: 'TOT-OUT-32', preco: 12500, custo: 6800, custo_reparo: 0, categoria: 'totens', estado: 'funcional', destaque: true },
      { nome: 'Leitor Honeywell Voyager', sku: 'PER-HON-BC', preco: 349.90, custo: 180, custo_reparo: 0, categoria: 'perifericos', estado: 'funcional', destaque: false },
      { nome: 'Leitor 2D Elgin EL250', sku: 'PER-ELG-250', preco: 489, custo: 210, custo_reparo: 0, categoria: 'perifericos', estado: 'funcional', destaque: false },
      { nome: 'Gaveta de Dinheiro Bematech', sku: 'PER-GAV-BEMA', preco: 290, custo: 120, custo_reparo: 0, categoria: 'perifericos', estado: 'funcional', destaque: false },
      { nome: 'Teclado Reduzido TECToy', sku: 'PER-TECL-TEC', preco: 199, custo: 85, custo_reparo: 0, categoria: 'perifericos', estado: 'funcional', destaque: false },
      { nome: 'Display de Cliente VFD', sku: 'PER-VFD-CLI', preco: 380, custo: 160, custo_reparo: 25, categoria: 'perifericos', estado: 'reparado', destaque: false },
      { nome: 'SAT Fiscal Elgin', sku: 'PER-SAT-ELG', preco: 850, custo: 480, custo_reparo: 0, categoria: 'perifericos', estado: 'funcional', destaque: true },
      { nome: 'No-break 600VA SMS', sku: 'PER-NBK-SMS', preco: 420, custo: 200, custo_reparo: 0, categoria: 'perifericos', estado: 'funcional', destaque: false },
      { nome: 'Switch 8 Portas TP-Link', sku: 'PER-SWT-TPL', preco: 180, custo: 75, custo_reparo: 0, categoria: 'perifericos', estado: 'funcional', destaque: false },
    ];

    // Create itens linked to lotes, then produtos linked to itens
    const categoriasEnum = ['impressora', 'impressora', 'impressora', 'monitor', 'monitor', 'monitor', 'cpu', 'cpu', 'cpu', 'totem', 'totem', 'totem', 'periferico', 'periferico', 'periferico', 'periferico', 'periferico', 'periferico', 'periferico', 'periferico'];

    for (let pi = 0; pi < produtos.length; pi++) {
      const p = produtos[pi];
      const loteId = loteIds[pi % loteIds.length] || null;

      // Create item
      const { data: item } = await supabase
        .from('itens')
        .upsert({
          empresa_id: empresaId,
          sku_item: p.sku,
          categoria: categoriasEnum[pi] as any,
          tipo_entrada: loteId ? 'lote' : 'unidade',
          estado_entrada: p.estado === 'funcional' ? 'funcional' : 'defeito_leve',
          estado_atual: p.estado as any,
          custo_aquisicao: p.custo,
          lote_id: loteId,
          marca: p.nome.split(' ')[1] || 'BR Touch',
          modelo: p.nome,
          triagem_concluida: true,
        }, { onConflict: 'empresa_id,sku_item' })
        .select().single();

      const itemId = item?.id || null;

      // Create produto
      const tempoEstoque = Math.floor(Math.random() * 40);
      const margem = p.preco - (p.custo + p.custo_reparo);
      const score = parseFloat(((margem * 0.6) - (tempoEstoque * 0.4)).toFixed(2));
      let recomendacao: string;
      if (score >= 8) recomendacao = 'vender';
      else if (score >= 5) recomendacao = 'promover';
      else if (score >= 3) recomendacao = 'reparar';
      else if (score >= 1) recomendacao = 'ajustar_preco';
      else recomendacao = 'desmontar';

      const { data: prod } = await supabase
        .from('produtos')
        .upsert({
          empresa_id: empresaId,
          categoria_id: catMap[p.categoria] || null,
          item_id: itemId,
          nome: p.nome, sku: p.sku, preco: p.preco, custo: p.custo,
          custo_reparo: p.custo_reparo, estado: p.estado,
          destaque: p.destaque, ativo: true, score, recomendacao,
        }, { onConflict: 'empresa_id,sku' })
        .select().single();

      if (prod) {
        await supabase.from('estoque').upsert({
          empresa_id: empresaId, produto_id: prod.id,
          qtd_atual: Math.floor(Math.random() * 20) + 3,
          qtd_reservada: 0, qtd_minima: 2,
          local_armazem: 'principal',
          tempo_estoque_dias: tempoEstoque,
        }, { onConflict: 'produto_id' });
      }
    }

    // 11. Spare parts
    const pecas = [
      { nome: 'Cabeça Térmica Elgin', sku: 'PEC-CAB-ELGIN', custo_unitario: 120, qtd: 8 },
      { nome: 'Guilhotina Bematech', sku: 'PEC-GUIL-BEMA', custo_unitario: 85, qtd: 5 },
      { nome: 'Placa Lógica MP-4200', sku: 'PEC-PL-4200', custo_unitario: 200, qtd: 3 },
      { nome: 'Painel Touch 15"', sku: 'PEC-TOUCH-15', custo_unitario: 350, qtd: 4 },
      { nome: 'Fonte 12V 5A', sku: 'PEC-FONTE-12V', custo_unitario: 45, qtd: 12 },
      { nome: 'Cabo USB-B', sku: 'PEC-CABO-USB', custo_unitario: 15, qtd: 20 },
      { nome: 'Conector RJ45 Cat6', sku: 'PEC-RJ45-C6', custo_unitario: 8, qtd: 50 },
      { nome: 'Sensor IR Touch', sku: 'PEC-SENSOR-IR', custo_unitario: 280, qtd: 6 },
      { nome: 'Placa Controladora LCD', sku: 'PEC-CTRL-LCD', custo_unitario: 180, qtd: 4 },
      { nome: 'Motor Stepper 42mm', sku: 'PEC-MOTOR-42', custo_unitario: 65, qtd: 10 },
    ];
    for (const p of pecas) {
      await supabase.from('estoque_pecas').upsert({
        empresa_id: empresaId, nome: p.nome, sku: p.sku,
        custo_unitario: p.custo_unitario, qtd_atual: p.qtd,
        qtd_reservada: 0, qtd_minima: 2,
      }, { onConflict: 'empresa_id,sku' });
    }

    return new Response(JSON.stringify({
      success: true,
      empresa_id: empresaId,
      message: 'Seed completo! 5 admins, 8 técnicos, 5 operadores, 200 clientes, 10 lotes, 20 produtos, 10 peças.',
      credenciais: 'admin@brtouch.com.br / admin123',
      stats: {
        admins: 5, tecnicos: 8, operadores: 5, clientes: 200,
        lotes: loteIds.length, produtos: produtos.length, pecas: pecas.length,
      },
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
