import { createContext, useContext, useState, ReactNode } from 'react';

import imgTotem21 from '@/assets/products/totem-slim-21.jpg';
import imgMonitor15 from '@/assets/products/monitor-touch-15.jpg';
import imgImpressora from '@/assets/products/impressora-termica.jpg';
import imgTotemOut from '@/assets/products/totem-outdoor-32.jpg';
import imgLeitor from '@/assets/products/leitor-barcode.jpg';
import imgCpu from '@/assets/products/cpu-fanless.jpg';

interface DemoContextType {
  demoMode: boolean;
  toggleDemo: () => void;
}

const DemoContext = createContext<DemoContextType>({ demoMode: false, toggleDemo: () => {} });

export const useDemo = () => useContext(DemoContext);

export const MOCK_PRODUTOS = [
  {
    id: 'demo-1',
    nome: 'Totem Slim 21" Touch',
    sku: 'BRT-TSL21',
    preco: 4890,
    custo: 2200,
    custo_reparo: 0,
    descricao: 'Totem de autoatendimento com tela touch capacitiva de 21 polegadas, estrutura em aço carbono com pintura eletrostática.',
    estado: 'funcional' as const,
    imagem_url: imgTotem21,
    destaque: true,
    ativo: true,
    categoria_id: 'demo-cat-1',
    empresa_id: 'demo-emp',
    item_id: 'demo-item-1',
    recomendacao: 'vender' as const,
    score: 9.2,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    qtd_atual: 12,
    qtd_reservada: 2,
    qtd_minima: 3,
    tempo_estoque_dias: 15,
    categoria_nome: 'Totens',
  },
  {
    id: 'demo-2',
    nome: 'Monitor Touch 15" PCAP',
    sku: 'BRT-MT15P',
    preco: 2190,
    custo: 980,
    custo_reparo: 0,
    descricao: 'Monitor touchscreen 15 polegadas com tecnologia PCAP, ideal para PDV e quiosques interativos.',
    estado: 'funcional' as const,
    imagem_url: imgMonitor15,
    destaque: true,
    ativo: true,
    categoria_id: 'demo-cat-2',
    empresa_id: 'demo-emp',
    item_id: 'demo-item-2',
    recomendacao: 'vender' as const,
    score: 8.5,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    qtd_atual: 25,
    qtd_reservada: 5,
    qtd_minima: 5,
    tempo_estoque_dias: 8,
    categoria_nome: 'Monitores',
  },
  {
    id: 'demo-3',
    nome: 'Impressora Térmica 80mm USB',
    sku: 'BRT-IMP80U',
    preco: 890,
    custo: 320,
    custo_reparo: 45,
    descricao: 'Impressora térmica de alta velocidade, 250mm/s, guilhotina automática. Conexão USB + Serial.',
    estado: 'funcional' as const,
    imagem_url: imgImpressora,
    destaque: false,
    ativo: true,
    categoria_id: 'demo-cat-3',
    empresa_id: 'demo-emp',
    item_id: 'demo-item-3',
    recomendacao: 'vender' as const,
    score: 7.8,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    qtd_atual: 40,
    qtd_reservada: 3,
    qtd_minima: 10,
    tempo_estoque_dias: 5,
    categoria_nome: 'Impressoras',
  },
  {
    id: 'demo-4',
    nome: 'Totem Outdoor 32" IP65',
    sku: 'BRT-TOD32',
    preco: 12500,
    custo: 6800,
    custo_reparo: 0,
    descricao: 'Totem para uso externo com certificação IP65, tela de alta luminosidade (2500 nits), resistente a chuva e poeira.',
    estado: 'funcional' as const,
    imagem_url: imgTotemOut,
    destaque: true,
    ativo: true,
    categoria_id: 'demo-cat-1',
    empresa_id: 'demo-emp',
    item_id: 'demo-item-4',
    recomendacao: 'vender' as const,
    score: 9.5,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    qtd_atual: 4,
    qtd_reservada: 1,
    qtd_minima: 2,
    tempo_estoque_dias: 30,
    categoria_nome: 'Totens',
  },
  {
    id: 'demo-5',
    nome: 'Leitor de Código de Barras 2D',
    sku: 'BRT-LCB2D',
    preco: 450,
    custo: 150,
    custo_reparo: 0,
    descricao: 'Scanner 2D omnidirecional, leitura de QR Code e boletos. Conexão USB plug-and-play.',
    estado: 'funcional' as const,
    imagem_url: imgLeitor,
    destaque: false,
    ativo: true,
    categoria_id: 'demo-cat-4',
    empresa_id: 'demo-emp',
    item_id: 'demo-item-5',
    recomendacao: 'promover' as const,
    score: 6.2,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    qtd_atual: 60,
    qtd_reservada: 8,
    qtd_minima: 15,
    tempo_estoque_dias: 3,
    categoria_nome: 'Periféricos',
  },
  {
    id: 'demo-6',
    nome: 'CPU Embarcada i5 Fanless',
    sku: 'BRT-CPUi5F',
    preco: 3200,
    custo: 1800,
    custo_reparo: 120,
    descricao: 'Computador embarcado sem ventilador, Intel Core i5, 8GB RAM, SSD 256GB. Ideal para totens e sinalização digital.',
    estado: 'reparado' as const,
    imagem_url: imgCpu,
    destaque: true,
    ativo: true,
    categoria_id: 'demo-cat-5',
    empresa_id: 'demo-emp',
    item_id: 'demo-item-6',
    recomendacao: 'vender' as const,
    score: 7.0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    qtd_atual: 8,
    qtd_reservada: 0,
    qtd_minima: 3,
    tempo_estoque_dias: 22,
    categoria_nome: 'CPUs',
  },
];

export function DemoProvider({ children }: { children: ReactNode }) {
  const [demoMode, setDemoMode] = useState(false);

  return (
    <DemoContext.Provider value={{ demoMode, toggleDemo: () => setDemoMode((p) => !p) }}>
      {children}
    </DemoContext.Provider>
  );
}
