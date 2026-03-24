import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { ProdutoMock } from '@/lib/decisionEngine';

export interface CarrinhoItem {
  produto_id: string;
  nome: string;
  sku: string;
  categoria: string;
  preco_snapshot: number;
  custo: number;
  quantidade: number;
  imagem?: string;
}

interface CarrinhoState {
  itens: CarrinhoItem[];
  addItem: (produto: ProdutoMock, qtd?: number) => void;
  removeItem: (produto_id: string) => void;
  updateQtd: (produto_id: string, qtd: number) => void;
  clearCart: () => void;
  totalItens: number;
  subtotal: number;
}

const CarrinhoContext = createContext<CarrinhoState | undefined>(undefined);

export function CarrinhoProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<CarrinhoItem[]>([]);

  const addItem = useCallback((produto: ProdutoMock, qtd = 1) => {
    setItens((prev) => {
      const existing = prev.find((i) => i.produto_id === produto.id);
      if (existing) {
        return prev.map((i) =>
          i.produto_id === produto.id ? { ...i, quantidade: i.quantidade + qtd } : i,
        );
      }
      return [
        ...prev,
        {
          produto_id: produto.id,
          nome: produto.nome,
          sku: produto.sku,
          categoria: produto.categoria,
          preco_snapshot: produto.preco,
          custo: produto.custo,
          quantidade: qtd,
        },
      ];
    });
  }, []);

  const removeItem = useCallback((produto_id: string) => {
    setItens((prev) => prev.filter((i) => i.produto_id !== produto_id));
  }, []);

  const updateQtd = useCallback((produto_id: string, qtd: number) => {
    if (qtd <= 0) {
      setItens((prev) => prev.filter((i) => i.produto_id !== produto_id));
      return;
    }
    setItens((prev) => prev.map((i) => (i.produto_id === produto_id ? { ...i, quantidade: qtd } : i)));
  }, []);

  const clearCart = useCallback(() => setItens([]), []);

  const totalItens = itens.reduce((s, i) => s + i.quantidade, 0);
  const subtotal = itens.reduce((s, i) => s + i.preco_snapshot * i.quantidade, 0);

  return (
    <CarrinhoContext.Provider value={{ itens, addItem, removeItem, updateQtd, clearCart, totalItens, subtotal }}>
      {children}
    </CarrinhoContext.Provider>
  );
}

export function useCarrinho(): CarrinhoState {
  const ctx = useContext(CarrinhoContext);
  if (!ctx) throw new Error('useCarrinho must be used within CarrinhoProvider');
  return ctx;
}
