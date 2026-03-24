export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      alertas: {
        Row: {
          created_at: string
          descricao: string
          empresa_id: string
          id: string
          peca_id: string | null
          prioridade: Database["public"]["Enums"]["prioridade_alerta"]
          produto_id: string | null
          resolvido: boolean
          resolvido_em: string | null
          resolvido_por: string | null
          tipo: Database["public"]["Enums"]["tipo_alerta"]
        }
        Insert: {
          created_at?: string
          descricao: string
          empresa_id: string
          id?: string
          peca_id?: string | null
          prioridade?: Database["public"]["Enums"]["prioridade_alerta"]
          produto_id?: string | null
          resolvido?: boolean
          resolvido_em?: string | null
          resolvido_por?: string | null
          tipo: Database["public"]["Enums"]["tipo_alerta"]
        }
        Update: {
          created_at?: string
          descricao?: string
          empresa_id?: string
          id?: string
          peca_id?: string | null
          prioridade?: Database["public"]["Enums"]["prioridade_alerta"]
          produto_id?: string | null
          resolvido?: boolean
          resolvido_em?: string | null
          resolvido_por?: string | null
          tipo?: Database["public"]["Enums"]["tipo_alerta"]
        }
        Relationships: [
          {
            foreignKeyName: "alertas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "estoque_pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_publicos"
            referencedColumns: ["id"]
          },
        ]
      }
      carrinho_itens: {
        Row: {
          carrinho_id: string
          created_at: string
          id: string
          preco_snapshot: number
          produto_id: string
          quantidade: number
        }
        Insert: {
          carrinho_id: string
          created_at?: string
          id?: string
          preco_snapshot?: number
          produto_id: string
          quantidade?: number
        }
        Update: {
          carrinho_id?: string
          created_at?: string
          id?: string
          preco_snapshot?: number
          produto_id?: string
          quantidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "carrinho_itens_carrinho_id_fkey"
            columns: ["carrinho_id"]
            isOneToOne: false
            referencedRelation: "carrinhos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carrinho_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carrinho_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_publicos"
            referencedColumns: ["id"]
          },
        ]
      }
      carrinhos: {
        Row: {
          ativo: boolean
          cliente_id: string
          created_at: string
          empresa_id: string
          id: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          cliente_id: string
          created_at?: string
          empresa_id: string
          id?: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cliente_id?: string
          created_at?: string
          empresa_id?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carrinhos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias: {
        Row: {
          created_at: string
          descricao: string | null
          empresa_id: string
          id: string
          nome: string
          slug: string
        }
        Insert: {
          created_at?: string
          descricao?: string | null
          empresa_id: string
          id?: string
          nome: string
          slug: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          empresa_id?: string
          id?: string
          nome?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "categorias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      comissoes_dev: {
        Row: {
          created_at: string
          empresa_id: string
          id: string
          pedido_id: string
          status: string
          taxa_comissao: number
          valor_comissao: number
          valor_pedido: number
        }
        Insert: {
          created_at?: string
          empresa_id: string
          id?: string
          pedido_id: string
          status?: string
          taxa_comissao: number
          valor_comissao: number
          valor_pedido: number
        }
        Update: {
          created_at?: string
          empresa_id?: string
          id?: string
          pedido_id?: string
          status?: string
          taxa_comissao?: number
          valor_comissao?: number
          valor_pedido?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissoes_dev_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_dev_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: true
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      decisoes_produto: {
        Row: {
          created_at: string
          decidido_por: string | null
          empresa_id: string
          id: string
          item_id: string | null
          motivo_override: string | null
          produto_id: string | null
          recomendacao: Database["public"]["Enums"]["recomendacao_decisao"]
          recomendacao_override:
            | Database["public"]["Enums"]["recomendacao_decisao"]
            | null
          score: number
        }
        Insert: {
          created_at?: string
          decidido_por?: string | null
          empresa_id: string
          id?: string
          item_id?: string | null
          motivo_override?: string | null
          produto_id?: string | null
          recomendacao: Database["public"]["Enums"]["recomendacao_decisao"]
          recomendacao_override?:
            | Database["public"]["Enums"]["recomendacao_decisao"]
            | null
          score: number
        }
        Update: {
          created_at?: string
          decidido_por?: string | null
          empresa_id?: string
          id?: string
          item_id?: string | null
          motivo_override?: string | null
          produto_id?: string | null
          recomendacao?: Database["public"]["Enums"]["recomendacao_decisao"]
          recomendacao_override?:
            | Database["public"]["Enums"]["recomendacao_decisao"]
            | null
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "decisoes_produto_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decisoes_produto_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decisoes_produto_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decisoes_produto_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_publicos"
            referencedColumns: ["id"]
          },
        ]
      }
      desmontagem_pecas: {
        Row: {
          created_at: string
          custo_estimado: number
          desmontagem_id: string
          id: string
          nome: string
          peca_estoque_id: string | null
          quantidade: number
          sku: string | null
          status: Database["public"]["Enums"]["status_peca_desmontagem"]
        }
        Insert: {
          created_at?: string
          custo_estimado?: number
          desmontagem_id: string
          id?: string
          nome: string
          peca_estoque_id?: string | null
          quantidade?: number
          sku?: string | null
          status?: Database["public"]["Enums"]["status_peca_desmontagem"]
        }
        Update: {
          created_at?: string
          custo_estimado?: number
          desmontagem_id?: string
          id?: string
          nome?: string
          peca_estoque_id?: string | null
          quantidade?: number
          sku?: string | null
          status?: Database["public"]["Enums"]["status_peca_desmontagem"]
        }
        Relationships: [
          {
            foreignKeyName: "desmontagem_pecas_desmontagem_id_fkey"
            columns: ["desmontagem_id"]
            isOneToOne: false
            referencedRelation: "desmontagens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desmontagem_pecas_peca_estoque_id_fkey"
            columns: ["peca_estoque_id"]
            isOneToOne: false
            referencedRelation: "estoque_pecas"
            referencedColumns: ["id"]
          },
        ]
      }
      desmontagens: {
        Row: {
          created_at: string
          empresa_id: string
          id: string
          item_id: string
          notas: string | null
          responsavel_id: string | null
          status: Database["public"]["Enums"]["status_desmontagem"]
          updated_at: string
          valor_recuperado: number
        }
        Insert: {
          created_at?: string
          empresa_id: string
          id?: string
          item_id: string
          notas?: string | null
          responsavel_id?: string | null
          status?: Database["public"]["Enums"]["status_desmontagem"]
          updated_at?: string
          valor_recuperado?: number
        }
        Update: {
          created_at?: string
          empresa_id?: string
          id?: string
          item_id?: string
          notas?: string | null
          responsavel_id?: string | null
          status?: Database["public"]["Enums"]["status_desmontagem"]
          updated_at?: string
          valor_recuperado?: number
        }
        Relationships: [
          {
            foreignKeyName: "desmontagens_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desmontagens_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "itens"
            referencedColumns: ["id"]
          },
        ]
      }
      empresas: {
        Row: {
          cnpj: string | null
          created_at: string
          id: string
          nome: string
          status: Database["public"]["Enums"]["status_usuario"]
          taxa_comissao: number
          updated_at: string
        }
        Insert: {
          cnpj?: string | null
          created_at?: string
          id?: string
          nome: string
          status?: Database["public"]["Enums"]["status_usuario"]
          taxa_comissao?: number
          updated_at?: string
        }
        Update: {
          cnpj?: string | null
          created_at?: string
          id?: string
          nome?: string
          status?: Database["public"]["Enums"]["status_usuario"]
          taxa_comissao?: number
          updated_at?: string
        }
        Relationships: []
      }
      estoque: {
        Row: {
          created_at: string
          empresa_id: string
          id: string
          local_armazem: string | null
          produto_id: string
          qtd_atual: number
          qtd_minima: number
          qtd_reservada: number
          tempo_estoque_dias: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          empresa_id: string
          id?: string
          local_armazem?: string | null
          produto_id: string
          qtd_atual?: number
          qtd_minima?: number
          qtd_reservada?: number
          tempo_estoque_dias?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          empresa_id?: string
          id?: string
          local_armazem?: string | null
          produto_id?: string
          qtd_atual?: number
          qtd_minima?: number
          qtd_reservada?: number
          tempo_estoque_dias?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: true
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: true
            referencedRelation: "produtos_publicos"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_pecas: {
        Row: {
          created_at: string
          custo_unitario: number
          descricao: string | null
          empresa_id: string
          id: string
          local_armazem: string | null
          nome: string
          qtd_atual: number
          qtd_minima: number
          qtd_reservada: number
          sku: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          custo_unitario?: number
          descricao?: string | null
          empresa_id: string
          id?: string
          local_armazem?: string | null
          nome: string
          qtd_atual?: number
          qtd_minima?: number
          qtd_reservada?: number
          sku: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custo_unitario?: number
          descricao?: string | null
          empresa_id?: string
          id?: string
          local_armazem?: string | null
          nome?: string
          qtd_atual?: number
          qtd_minima?: number
          qtd_reservada?: number
          sku?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_pecas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      itens: {
        Row: {
          categoria: Database["public"]["Enums"]["categoria_item"]
          created_at: string
          custo_aquisicao: number
          empresa_id: string
          estado_atual: Database["public"]["Enums"]["estado_item"]
          estado_entrada: Database["public"]["Enums"]["estado_entrada"]
          fornecedor: string | null
          id: string
          lote_id: string | null
          marca: string | null
          modelo: string | null
          notas_triagem: string | null
          numero_serie: string | null
          sku_item: string
          tipo_entrada: Database["public"]["Enums"]["tipo_entrada"]
          triagem_concluida: boolean
          updated_at: string
        }
        Insert: {
          categoria: Database["public"]["Enums"]["categoria_item"]
          created_at?: string
          custo_aquisicao?: number
          empresa_id: string
          estado_atual?: Database["public"]["Enums"]["estado_item"]
          estado_entrada?: Database["public"]["Enums"]["estado_entrada"]
          fornecedor?: string | null
          id?: string
          lote_id?: string | null
          marca?: string | null
          modelo?: string | null
          notas_triagem?: string | null
          numero_serie?: string | null
          sku_item: string
          tipo_entrada?: Database["public"]["Enums"]["tipo_entrada"]
          triagem_concluida?: boolean
          updated_at?: string
        }
        Update: {
          categoria?: Database["public"]["Enums"]["categoria_item"]
          created_at?: string
          custo_aquisicao?: number
          empresa_id?: string
          estado_atual?: Database["public"]["Enums"]["estado_item"]
          estado_entrada?: Database["public"]["Enums"]["estado_entrada"]
          fornecedor?: string | null
          id?: string
          lote_id?: string | null
          marca?: string | null
          modelo?: string | null
          notas_triagem?: string | null
          numero_serie?: string | null
          sku_item?: string
          tipo_entrada?: Database["public"]["Enums"]["tipo_entrada"]
          triagem_concluida?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_itens_lote"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      logs_acesso: {
        Row: {
          acao: string
          created_at: string
          detalhes: Json | null
          empresa_id: string | null
          id: string
          usuario_id: string | null
        }
        Insert: {
          acao: string
          created_at?: string
          detalhes?: Json | null
          empresa_id?: string | null
          id?: string
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          created_at?: string
          detalhes?: Json | null
          empresa_id?: string | null
          id?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "logs_acesso_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      lotes: {
        Row: {
          created_at: string
          custo_total: number
          empresa_id: string
          fornecedor: string | null
          id: string
          notas: string | null
          quantidade_total: number
        }
        Insert: {
          created_at?: string
          custo_total?: number
          empresa_id: string
          fornecedor?: string | null
          id?: string
          notas?: string | null
          quantidade_total?: number
        }
        Update: {
          created_at?: string
          custo_total?: number
          empresa_id?: string
          fornecedor?: string | null
          id?: string
          notas?: string | null
          quantidade_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "lotes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      movimentacoes_estoque: {
        Row: {
          created_at: string
          empresa_id: string
          entidade_id: string
          entidade_tipo: string
          id: string
          motivo: string
          quantidade: number
          referencia_id: string | null
          referencia_tipo: Database["public"]["Enums"]["referencia_tipo"] | null
          tipo: Database["public"]["Enums"]["tipo_movimentacao"]
          usuario_id: string | null
        }
        Insert: {
          created_at?: string
          empresa_id: string
          entidade_id: string
          entidade_tipo?: string
          id?: string
          motivo: string
          quantidade: number
          referencia_id?: string | null
          referencia_tipo?:
            | Database["public"]["Enums"]["referencia_tipo"]
            | null
          tipo: Database["public"]["Enums"]["tipo_movimentacao"]
          usuario_id?: string | null
        }
        Update: {
          created_at?: string
          empresa_id?: string
          entidade_id?: string
          entidade_tipo?: string
          id?: string
          motivo?: string
          quantidade?: number
          referencia_id?: string | null
          referencia_tipo?:
            | Database["public"]["Enums"]["referencia_tipo"]
            | null
          tipo?: Database["public"]["Enums"]["tipo_movimentacao"]
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "movimentacoes_estoque_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      ordens_servico: {
        Row: {
          created_at: string
          custo_total: number | null
          data_conclusao: string | null
          data_inicio: string | null
          diagnostico: string | null
          empresa_id: string
          id: string
          item_id: string
          numero_os: string
          resultado: Database["public"]["Enums"]["resultado_os"] | null
          solucao: string | null
          status: Database["public"]["Enums"]["status_os"]
          tecnico_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          custo_total?: number | null
          data_conclusao?: string | null
          data_inicio?: string | null
          diagnostico?: string | null
          empresa_id: string
          id?: string
          item_id: string
          numero_os: string
          resultado?: Database["public"]["Enums"]["resultado_os"] | null
          solucao?: string | null
          status?: Database["public"]["Enums"]["status_os"]
          tecnico_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          custo_total?: number | null
          data_conclusao?: string | null
          data_inicio?: string | null
          diagnostico?: string | null
          empresa_id?: string
          id?: string
          item_id?: string
          numero_os?: string
          resultado?: Database["public"]["Enums"]["resultado_os"] | null
          solucao?: string | null
          status?: Database["public"]["Enums"]["status_os"]
          tecnico_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ordens_servico_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordens_servico_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "itens"
            referencedColumns: ["id"]
          },
        ]
      }
      os_pecas: {
        Row: {
          created_at: string
          id: string
          os_id: string
          peca_id: string
          qtd_reservada: number
          qtd_utilizada: number
          status: Database["public"]["Enums"]["status_peca_os"]
        }
        Insert: {
          created_at?: string
          id?: string
          os_id: string
          peca_id: string
          qtd_reservada?: number
          qtd_utilizada?: number
          status?: Database["public"]["Enums"]["status_peca_os"]
        }
        Update: {
          created_at?: string
          id?: string
          os_id?: string
          peca_id?: string
          qtd_reservada?: number
          qtd_utilizada?: number
          status?: Database["public"]["Enums"]["status_peca_os"]
        }
        Relationships: [
          {
            foreignKeyName: "os_pecas_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_pecas_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "estoque_pecas"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamentos: {
        Row: {
          cod_transacao: string | null
          created_at: string
          dados_gateway: Json | null
          gateway: string | null
          id: string
          metodo: string
          pedido_id: string
          status: Database["public"]["Enums"]["status_pagamento"]
          updated_at: string
          valor: number
        }
        Insert: {
          cod_transacao?: string | null
          created_at?: string
          dados_gateway?: Json | null
          gateway?: string | null
          id?: string
          metodo: string
          pedido_id: string
          status?: Database["public"]["Enums"]["status_pagamento"]
          updated_at?: string
          valor: number
        }
        Update: {
          cod_transacao?: string | null
          created_at?: string
          dados_gateway?: Json | null
          gateway?: string | null
          id?: string
          metodo?: string
          pedido_id?: string
          status?: Database["public"]["Enums"]["status_pagamento"]
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedido_itens: {
        Row: {
          created_at: string
          custo_snapshot: number
          id: string
          nome_snapshot: string
          pedido_id: string
          preco_snapshot: number
          produto_id: string
          quantidade: number
          sku_snapshot: string
          subtotal: number
        }
        Insert: {
          created_at?: string
          custo_snapshot?: number
          id?: string
          nome_snapshot: string
          pedido_id: string
          preco_snapshot: number
          produto_id: string
          quantidade?: number
          sku_snapshot: string
          subtotal?: number
        }
        Update: {
          created_at?: string
          custo_snapshot?: number
          id?: string
          nome_snapshot?: string
          pedido_id?: string
          preco_snapshot?: number
          produto_id?: string
          quantidade?: number
          sku_snapshot?: string
          subtotal?: number
        }
        Relationships: [
          {
            foreignKeyName: "pedido_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedido_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedido_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_publicos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          cliente_email: string | null
          cliente_id: string | null
          cliente_nome: string
          cod_transacao: string | null
          created_at: string
          desconto: number
          empresa_id: string
          endereco_entrega: Json | null
          frete: number
          gateway_transacao: string | null
          id: string
          lucro_bruto: number
          lucro_empresa: number
          lucro_liquido: number
          metodo_pagamento: string | null
          numero_pedido: string
          status_pagamento: Database["public"]["Enums"]["status_pagamento"]
          status_pedido: Database["public"]["Enums"]["status_pedido"]
          subtotal: number
          total: number
          updated_at: string
        }
        Insert: {
          cliente_email?: string | null
          cliente_id?: string | null
          cliente_nome?: string
          cod_transacao?: string | null
          created_at?: string
          desconto?: number
          empresa_id: string
          endereco_entrega?: Json | null
          frete?: number
          gateway_transacao?: string | null
          id?: string
          lucro_bruto?: number
          lucro_empresa?: number
          lucro_liquido?: number
          metodo_pagamento?: string | null
          numero_pedido: string
          status_pagamento?: Database["public"]["Enums"]["status_pagamento"]
          status_pedido?: Database["public"]["Enums"]["status_pedido"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Update: {
          cliente_email?: string | null
          cliente_id?: string | null
          cliente_nome?: string
          cod_transacao?: string | null
          created_at?: string
          desconto?: number
          empresa_id?: string
          endereco_entrega?: Json | null
          frete?: number
          gateway_transacao?: string | null
          id?: string
          lucro_bruto?: number
          lucro_empresa?: number
          lucro_liquido?: number
          metodo_pagamento?: string | null
          numero_pedido?: string
          status_pagamento?: Database["public"]["Enums"]["status_pagamento"]
          status_pedido?: Database["public"]["Enums"]["status_pedido"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          ativo: boolean
          categoria_id: string | null
          created_at: string
          custo: number
          custo_reparo: number
          descricao: string | null
          destaque: boolean
          empresa_id: string
          estado: Database["public"]["Enums"]["estado_item"]
          id: string
          imagem_url: string | null
          item_id: string | null
          nome: string
          preco: number
          recomendacao:
            | Database["public"]["Enums"]["recomendacao_decisao"]
            | null
          score: number | null
          sku: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          categoria_id?: string | null
          created_at?: string
          custo?: number
          custo_reparo?: number
          descricao?: string | null
          destaque?: boolean
          empresa_id: string
          estado?: Database["public"]["Enums"]["estado_item"]
          id?: string
          imagem_url?: string | null
          item_id?: string | null
          nome: string
          preco?: number
          recomendacao?:
            | Database["public"]["Enums"]["recomendacao_decisao"]
            | null
          score?: number | null
          sku: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          categoria_id?: string | null
          created_at?: string
          custo?: number
          custo_reparo?: number
          descricao?: string | null
          destaque?: boolean
          empresa_id?: string
          estado?: Database["public"]["Enums"]["estado_item"]
          id?: string
          imagem_url?: string | null
          item_id?: string | null
          nome?: string
          preco?: number
          recomendacao?:
            | Database["public"]["Enums"]["recomendacao_decisao"]
            | null
          score?: number | null
          sku?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_produtos_item"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          empresa_id: string | null
          id: string
          nome: string
          status: Database["public"]["Enums"]["status_usuario"]
          tipo_usuario: Database["public"]["Enums"]["tipo_usuario"]
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          empresa_id?: string | null
          id?: string
          nome?: string
          status?: Database["public"]["Enums"]["status_usuario"]
          tipo_usuario?: Database["public"]["Enums"]["tipo_usuario"]
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          empresa_id?: string | null
          id?: string
          nome?: string
          status?: Database["public"]["Enums"]["status_usuario"]
          tipo_usuario?: Database["public"]["Enums"]["tipo_usuario"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      totem_retiradas: {
        Row: {
          created_at: string
          empresa_id: string
          id: string
          motivo: string
          movimentacao_id: string | null
          nome_item: string
          operador_id: string
          os_vinculada: string | null
          peca_id: string | null
          produto_id: string | null
          quantidade: number
          sessao_id: string
          sku_item: string
          status: string
          tipo_item: string
        }
        Insert: {
          created_at?: string
          empresa_id: string
          id?: string
          motivo: string
          movimentacao_id?: string | null
          nome_item: string
          operador_id: string
          os_vinculada?: string | null
          peca_id?: string | null
          produto_id?: string | null
          quantidade: number
          sessao_id: string
          sku_item: string
          status?: string
          tipo_item: string
        }
        Update: {
          created_at?: string
          empresa_id?: string
          id?: string
          motivo?: string
          movimentacao_id?: string | null
          nome_item?: string
          operador_id?: string
          os_vinculada?: string | null
          peca_id?: string | null
          produto_id?: string | null
          quantidade?: number
          sessao_id?: string
          sku_item?: string
          status?: string
          tipo_item?: string
        }
        Relationships: [
          {
            foreignKeyName: "totem_retiradas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "totem_retiradas_movimentacao_id_fkey"
            columns: ["movimentacao_id"]
            isOneToOne: false
            referencedRelation: "movimentacoes_estoque"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "totem_retiradas_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "estoque_pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "totem_retiradas_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "totem_retiradas_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_publicos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "totem_retiradas_sessao_id_fkey"
            columns: ["sessao_id"]
            isOneToOne: false
            referencedRelation: "totem_sessoes"
            referencedColumns: ["id"]
          },
        ]
      }
      totem_sessoes: {
        Row: {
          aberta_em: string
          ativa: boolean
          empresa_id: string
          encerrada_em: string | null
          id: string
          operador_id: string
        }
        Insert: {
          aberta_em?: string
          ativa?: boolean
          empresa_id: string
          encerrada_em?: string | null
          id?: string
          operador_id: string
        }
        Update: {
          aberta_em?: string
          ativa?: boolean
          empresa_id?: string
          encerrada_em?: string | null
          id?: string
          operador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "totem_sessoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      produtos_publicos: {
        Row: {
          ativo: boolean | null
          categoria_id: string | null
          created_at: string | null
          descricao: string | null
          destaque: boolean | null
          empresa_id: string | null
          estado: Database["public"]["Enums"]["estado_item"] | null
          id: string | null
          imagem_url: string | null
          nome: string | null
          preco: number | null
          sku: string | null
        }
        Insert: {
          ativo?: boolean | null
          categoria_id?: string | null
          created_at?: string | null
          descricao?: string | null
          destaque?: boolean | null
          empresa_id?: string | null
          estado?: Database["public"]["Enums"]["estado_item"] | null
          id?: string | null
          imagem_url?: string | null
          nome?: string | null
          preco?: number | null
          sku?: string | null
        }
        Update: {
          ativo?: boolean | null
          categoria_id?: string | null
          created_at?: string | null
          descricao?: string | null
          destaque?: boolean | null
          empresa_id?: string | null
          estado?: Database["public"]["Enums"]["estado_item"] | null
          id?: string | null
          imagem_url?: string | null
          nome?: string | null
          preco?: number | null
          sku?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "produtos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      get_user_empresa_id: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      totem_retirar_peca: {
        Args: {
          p_empresa_id: string
          p_motivo: string
          p_operador_id: string
          p_os_vinculada?: string
          p_peca_id: string
          p_quantidade: number
          p_sessao_id: string
        }
        Returns: Json
      }
      totem_retirar_produto: {
        Args: {
          p_empresa_id: string
          p_motivo: string
          p_operador_id: string
          p_os_vinculada?: string
          p_produto_id: string
          p_quantidade: number
          p_sessao_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "operador" | "tecnico" | "cliente" | "dev"
      categoria_item:
        | "cpu"
        | "monitor"
        | "impressora"
        | "totem"
        | "periferico"
        | "outro"
      estado_entrada:
        | "funcional"
        | "defeito_leve"
        | "defeito_grave"
        | "desconhecido"
      estado_item:
        | "em_triagem"
        | "funcional"
        | "em_reparo"
        | "reparado"
        | "sem_viabilidade"
        | "desmontado"
      prioridade_alerta: "baixa" | "media" | "alta" | "critica"
      recomendacao_decisao:
        | "vender"
        | "promover"
        | "reparar"
        | "ajustar_preco"
        | "desmontar"
      referencia_tipo:
        | "pedido"
        | "os"
        | "desmontagem"
        | "ajuste"
        | "totem"
        | "entrada_lote"
      resultado_os: "reparado" | "nao_reparado" | "parcial"
      status_desmontagem: "em_andamento" | "concluida"
      status_os:
        | "aberta"
        | "em_diagnostico"
        | "em_reparo"
        | "aguardando_peca"
        | "concluida"
        | "cancelada"
      status_pagamento: "pendente" | "pago" | "falhou" | "reembolsado"
      status_peca_desmontagem: "aprovada" | "reprovada" | "descartada"
      status_peca_os: "reservada" | "utilizada" | "devolvida"
      status_pedido:
        | "pendente"
        | "confirmado"
        | "cancelado"
        | "enviado"
        | "entregue"
      status_usuario: "ativo" | "inativo" | "bloqueado"
      tipo_alerta:
        | "produto_parado"
        | "estoque_baixo"
        | "falta_peca"
        | "score_critico"
      tipo_entrada: "unidade" | "lote"
      tipo_movimentacao:
        | "entrada"
        | "saida"
        | "reserva"
        | "cancelamento_reserva"
        | "ajuste"
      tipo_usuario: "admin" | "operador" | "tecnico" | "cliente" | "dev"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "operador", "tecnico", "cliente", "dev"],
      categoria_item: [
        "cpu",
        "monitor",
        "impressora",
        "totem",
        "periferico",
        "outro",
      ],
      estado_entrada: [
        "funcional",
        "defeito_leve",
        "defeito_grave",
        "desconhecido",
      ],
      estado_item: [
        "em_triagem",
        "funcional",
        "em_reparo",
        "reparado",
        "sem_viabilidade",
        "desmontado",
      ],
      prioridade_alerta: ["baixa", "media", "alta", "critica"],
      recomendacao_decisao: [
        "vender",
        "promover",
        "reparar",
        "ajustar_preco",
        "desmontar",
      ],
      referencia_tipo: [
        "pedido",
        "os",
        "desmontagem",
        "ajuste",
        "totem",
        "entrada_lote",
      ],
      resultado_os: ["reparado", "nao_reparado", "parcial"],
      status_desmontagem: ["em_andamento", "concluida"],
      status_os: [
        "aberta",
        "em_diagnostico",
        "em_reparo",
        "aguardando_peca",
        "concluida",
        "cancelada",
      ],
      status_pagamento: ["pendente", "pago", "falhou", "reembolsado"],
      status_peca_desmontagem: ["aprovada", "reprovada", "descartada"],
      status_peca_os: ["reservada", "utilizada", "devolvida"],
      status_pedido: [
        "pendente",
        "confirmado",
        "cancelado",
        "enviado",
        "entregue",
      ],
      status_usuario: ["ativo", "inativo", "bloqueado"],
      tipo_alerta: [
        "produto_parado",
        "estoque_baixo",
        "falta_peca",
        "score_critico",
      ],
      tipo_entrada: ["unidade", "lote"],
      tipo_movimentacao: [
        "entrada",
        "saida",
        "reserva",
        "cancelamento_reserva",
        "ajuste",
      ],
      tipo_usuario: ["admin", "operador", "tecnico", "cliente", "dev"],
    },
  },
} as const
