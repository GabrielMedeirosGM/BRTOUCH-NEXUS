import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = await req.json();
    const {
      cliente_nome,
      cliente_email,
      metodo_pagamento,
      subtotal,
      frete,
      desconto,
      total,
      endereco_entrega,
      itens,
    } = body;

    if (!itens || itens.length === 0) {
      return new Response(JSON.stringify({ ok: false, erro: "Carrinho vazio" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1. Get empresa
    const { data: empresa, error: empErr } = await supabase
      .from("empresas")
      .select("id, taxa_comissao")
      .limit(1)
      .single();

    if (empErr || !empresa) {
      return new Response(JSON.stringify({ ok: false, erro: "Empresa não encontrada" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const numeroPedido = `PED-${Date.now().toString(36).toUpperCase()}`;
    const taxa = empresa.taxa_comissao || 5;

    // Calc financials
    const custoTotal = itens.reduce((s: number, i: any) => s + (i.custo || 0) * i.quantidade, 0);
    const lucroBruto = total - custoTotal;
    const valorComissao = parseFloat((total * (taxa / 100)).toFixed(2));
    const lucroEmpresa = lucroBruto - valorComissao;

    // 2. Create pedido
    const { data: pedido, error: pedidoErr } = await supabase
      .from("pedidos")
      .insert({
        empresa_id: empresa.id,
        numero_pedido: numeroPedido,
        cliente_nome: cliente_nome || "Cliente Anônimo",
        cliente_email: cliente_email || null,
        subtotal,
        frete,
        desconto,
        total,
        lucro_bruto: lucroBruto,
        lucro_liquido: lucroBruto - valorComissao,
        lucro_empresa: lucroEmpresa,
        metodo_pagamento,
        status_pedido: "pendente",
        status_pagamento: "pendente",
        endereco_entrega,
      })
      .select()
      .single();

    if (pedidoErr || !pedido) {
      return new Response(JSON.stringify({ ok: false, erro: pedidoErr?.message || "Erro ao criar pedido" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. Create pedido_itens
    const pedidoItens = itens.map((i: any) => ({
      pedido_id: pedido.id,
      produto_id: i.produto_id,
      nome_snapshot: i.nome,
      sku_snapshot: i.sku,
      preco_snapshot: i.preco_snapshot,
      custo_snapshot: i.custo || 0,
      quantidade: i.quantidade,
      subtotal: i.preco_snapshot * i.quantidade,
    }));

    await supabase.from("pedido_itens").insert(pedidoItens);

    // 4. Reserve stock for each item
    for (const item of itens) {
      const { data: est } = await supabase
        .from("estoque")
        .select("id, qtd_reservada")
        .eq("produto_id", item.produto_id)
        .single();

      if (est) {
        await supabase
          .from("estoque")
          .update({ qtd_reservada: est.qtd_reservada + item.quantidade })
          .eq("id", est.id);

        await supabase.from("movimentacoes_estoque").insert({
          empresa_id: empresa.id,
          entidade_tipo: "produto",
          entidade_id: item.produto_id,
          tipo: "reserva",
          quantidade: item.quantidade,
          motivo: `Reserva pedido ${numeroPedido}`,
          referencia_tipo: "pedido",
          referencia_id: pedido.id,
        });
      }
    }

    // 5. Create pagamento
    await supabase.from("pagamentos").insert({
      pedido_id: pedido.id,
      metodo: metodo_pagamento,
      valor: total,
      status: "pendente",
    });

    return new Response(
      JSON.stringify({
        ok: true,
        numero_pedido: numeroPedido,
        pedido_id: pedido.id,
        total,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, erro: err.message || "Erro interno" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
