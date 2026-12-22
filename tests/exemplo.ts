/**
 * Projeto de EXEMPLO com dados 100% inventados (pode ir para o GitHub).
 * Nenhum valor, nome ou data aqui vem da obra real.
 */
import { ORIGENS, type Projeto } from '../src/dominio';

export function projetoExemplo(): Projeto {
  return {
    categorias: ['Materiais', 'Mão de Obra', 'Financiamento Caixa'],
    formasPagamento: ['Pix', 'Cartão', 'Transferência'],
    bancos: ['Banco A'],
    etapasGasto: ['Pré-obra', 'Início da Obra', 'Etapa 1', 'Etapa 2', 'Etapa 3'],
    orcamentoPorCategoria: { Materiais: 60_000_00, 'Mão de Obra': 40_000_00, 'Financiamento Caixa': 5_000_00 },
    categoriasConstrucao: ['Materiais', 'Mão de Obra'],
    valorObraPLS: 100_000_00,
    servicosPLS: [
      { nome: 'Fundação', peso: 0.3, percentualExecutado: 1 },
      { nome: 'Paredes', peso: 0.7, percentualExecutado: 0.1 },
    ],
    lancamentos: [
      {
        id: 'a', fornecedor: 'Loja Fictícia', descricao: 'Cimento', categoria: 'Materiais', etapa: 'Início da Obra',
        forma: 'Pix', origem: ORIGENS.proprio, emissao: '2030-01-05',
        parcelas: [{ numero: 1, valor: 1_000_00, vencimento: '2030-01-05', pagamento: { data: '2030-01-05', banco: 'Banco A' } }],
      },
      {
        id: 'b', fornecedor: 'Pedreiro Exemplo', descricao: 'Semana 1', categoria: 'Mão de Obra', etapa: 'Etapa 1',
        forma: 'Pix', origem: ORIGENS.aDefinir, emissao: '2030-02-01',
        parcelas: [{ numero: 1, valor: 2_000_00, vencimento: '2030-02-03' }],
      },
      {
        id: 'c', fornecedor: 'Loja Fictícia', descricao: 'Areia', categoria: 'Materiais', etapa: 'Etapa 1',
        forma: 'Cartão', origem: ORIGENS.aDefinir, emissao: '2030-01-20',
        parcelas: [
          { numero: 1, valor: 500_00, vencimento: '2030-01-10', pagamento: { data: '2030-01-10', origem: ORIGENS.parcelaCaixa } },
          { numero: 2, valor: 500_00, vencimento: '2030-02-10' },
        ],
      },
      {
        id: 'd', fornecedor: 'Fornecedor Sem Lista', descricao: 'Item avulso', categoria: 'Categoria Antiga', etapa: 'Etapa 9',
        forma: 'Pix', origem: ORIGENS.proprio, emissao: '2030-01-02',
        parcelas: [{ numero: 1, valor: 100_00, vencimento: '2030-01-02' }],
      },
    ],
    entradas: [
      { id: 'e1', data: '2030-01-15', descricao: 'Aporte extra', origem: ORIGENS.proprio, valor: 300_00, recebida: true },
      { id: 'e2', data: '2030-03-01', descricao: 'Aporte futuro', origem: ORIGENS.proprio, valor: 700_00, recebida: false },
    ],
    caixa: {
      financiamentoObra: 90_000_00,
      fgts: 10_000_00,
      recursoProprioObra: 20_000_00,
      taoPercentual: 0.015,
      etapaDoRecursoProprio: 'Início da Obra',
      etapas: [
        { numero: 1, nome: 'Etapa 1', mesReferencia: '2030-01-11', percentualPrevisto: 0.4, percentualMedido: 0.42, dataLiberacao: '2030-01-20' },
        { numero: 2, nome: 'Etapa 2', mesReferencia: '2030-02-11', percentualPrevisto: 0.4 },
        { numero: 3, nome: 'Etapa 3', mesReferencia: '2030-03-11', percentualPrevisto: 0.2 },
      ],
      juros: { taxaMensal: 0.01, encargoBaseReais: 100, primeiroMesEstimado: '2030-01' },
      padraoContasAutomaticas: {
        fornecedor: 'Banco', categoria: 'Financiamento Caixa', forma: 'Transferência',
        origem: ORIGENS.proprio, etapaJuros: 'Início da Obra',
      },
    },
  };
}
