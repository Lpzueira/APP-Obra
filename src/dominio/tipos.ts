/**
 * Modelo de dados do APP OBRA.
 *
 * Regra de privacidade: NENHUM tipo aqui guarda o valor do lote, o valor total
 * do contrato nem o saldo devedor inicial (que permitiriam deduzir o lote).
 */
import type { Centavos } from './dinheiro';
import type { DataISO, MesISO } from './datas';

/** Origem do dinheiro. "A definir" = ainda não sei se sai do meu bolso ou da parcela CAIXA. */
export const ORIGENS = {
  proprio: 'Recursos Próprios',
  parcelaCaixa: 'Parcela CAIXA',
  financiamentoDespesas: 'Financiamento (despesas)',
  terceiros: 'Aporte de Terceiros',
  aDefinir: 'A definir',
} as const;
export type Origem = string;

export interface Pagamento {
  data: DataISO;
  /** Banco/conta de onde saiu o dinheiro (lista editável pelo usuário). */
  banco?: string;
  /** De onde saiu o dinheiro, decidido na hora de pagar. Se vazio, vale a origem do lançamento. */
  origem?: Origem;
}

export interface Parcela {
  numero: number; // 1, 2, 3…
  valor: Centavos;
  vencimento?: DataISO;
  pagamento?: Pagamento;
  /** Origem prevista só desta parcela, quando difere da do lançamento. */
  origem?: Origem;
  /** Emissão só desta parcela, quando difere da do lançamento (ex.: guias mensais). */
  emissao?: DataISO;
}

/** Um gasto lançado UMA vez; as parcelas ficam dentro dele. */
export interface Lancamento {
  id: string;
  fornecedor: string;
  descricao: string;
  categoria: string;
  etapa: string;
  forma: string; // Pix, Boleto, Cartão…
  origem: Origem; // origem prevista
  emissao?: DataISO;
  observacoes?: string;
  parcelas: Parcela[];
}

/** Dinheiro que entra (aportes, financiamento das despesas…). Liberações da CAIXA são geradas pelo cronograma. */
export interface Entrada {
  id: string;
  data: DataISO;
  descricao: string;
  origem: Origem;
  valor: Centavos;
  recebida: boolean; // false = prevista
}

export interface EtapaCaixa {
  numero: number;
  nome: string; // "Etapa 1"
  /** Mês de referência previsto na PLS (data usada nas projeções até a liberação real). */
  mesReferencia: DataISO;
  percentualPrevisto: number; // fração: 0.18 = 18%
  dataLevantamento?: DataISO; // data da PLS
  percentualMedido?: number;
  dataLiberacao?: DataISO; // crédito na conta
  /** Valor real recebido, se diferente do calculado. */
  valorRecebidoReal?: Centavos;
}

export interface JurosObraConfig {
  /**
   * Taxa mensal sobre o valor liberado (juros + TR + seguro MIP), calculada a partir
   * de duas cobranças reais. Ex.: 0,01 = 1% ao mês.
   */
  taxaMensal: number;
  /**
   * Valor do encargo antes das liberações da obra (em reais, com casas decimais),
   * já incluindo a parte fixa (seguro DFI + tarifa). Guardamos só ESTE número —
   * e não o saldo devedor — para o valor do lote não ficar registrado em lugar nenhum.
   */
  encargoBaseReais: number;
  /** Primeiro mês de referência a estimar (os anteriores já têm cobrança real lançada). */
  primeiroMesEstimado: MesISO;
}

export interface ContaAutomaticaPadrao {
  fornecedor: string;
  categoria: string;
  forma: string;
  origem: Origem;
}

export interface ConfigCaixa {
  financiamentoObra: Centavos; // ex.: 200.000,00
  fgts: Centavos; // ex.: 20.000,00
  /** Recurso próprio do contrato destinado à obra (ponto de partida do saldo). */
  recursoProprioObra: Centavos;
  taoPercentual: number; // 0.015
  etapas: EtapaCaixa[];
  /** Etapa de gasto que corresponde ao recurso próprio (ex.: "Início da Obra"). */
  etapaDoRecursoProprio?: string;
  juros?: JurosObraConfig;
  padraoContasAutomaticas: ContaAutomaticaPadrao & { etapaJuros: string };
  /** Pagamentos já feitos das contas automáticas (TAO e juros), pela chave da conta. */
  pagamentosAutomaticos?: Record<string, Pagamento>;
  /**
   * Como a CAIXA cobra a TAO. Vazio ou true (padrão): descontada no MESMO DIA da liberação.
   * false: regra antiga da planilha 2.11 (cobrada no encargo do dia 10 do mês seguinte).
   */
  taoNoDiaDaLiberacao?: boolean;
  /**
   * true: a TAO é 1,5% só da parte do FINANCIAMENTO de cada liberação (sem o FGTS),
   * como na planilha 2.12. Vazio/false: % sobre a liberação inteira (planilha 2.11).
   */
  taoSobreFinanciamento?: boolean;
  /** Substitui uma estimativa por um valor real (chave da conta → centavos). */
  valoresReaisAutomaticos?: Record<string, Centavos>;
  /** Checklist da vistoria de cada etapa (chave = número da etapa). */
  checklists?: Record<string, ItemChecklist[]>;
}

export interface ItemChecklist {
  texto: string;
  feito: boolean;
}

export interface ServicoPLS {
  nome: string;
  peso: number; // fração do valor da obra
  percentualExecutado: number;
}

export interface Projeto {
  categorias: string[];
  /** Formas de pagamento (Pix, Boleto, Cartão…), editáveis. */
  formasPagamento: string[];
  /** Bancos/contas de onde sai o dinheiro, editáveis (começa vazia). */
  bancos: string[];
  /** Etapas para classificar gastos (ex.: Pré-obra, Início da Obra, Etapa 1…). */
  etapasGasto: string[];
  orcamentoPorCategoria: Record<string, Centavos>;
  /**
   * Etapas pagas por fora da obra financiada (ex.: "Etapa futura (fora da Caixa)"): os gastos
   * contam no caixa e nos totais, mas NÃO no orçamento das categorias nem na comparação com a PLS.
   */
  etapasForaDoOrcamento?: string[];
  /** Categorias que contam como "construção" na comparação com a PLS. */
  categoriasConstrucao: string[];
  /** Valor da obra usado para distribuir os pesos da PLS (ex.: 300.000,00). */
  valorObraPLS: Centavos;
  servicosPLS: ServicoPLS[];
  lancamentos: Lancamento[];
  entradas: Entrada[];
  caixa: ConfigCaixa;
  /**
   * Estimativas do andamento físico entre uma PLS e outra (do dono ou do engenheiro),
   * em fração acumulada da obra (0,28 = 28%). Servem para prever se a próxima medição bate a meta.
   */
  andamentoEstimado?: AndamentoEstimado[];
  /** Guia da obra: fase atual e itens conferidos (só no app; não vai para o Excel). */
  guia?: EstadoGuia;
  /** Desenho da casa importado pelo dono (só no app e no backup; nunca no código público). */
  desenhoCasa?: import('./desenho-casa').DesenhoCasa;
}

export interface AndamentoEstimado {
  data: DataISO;
  percentual: number;
}

export type Status = 'Pago' | 'Pendente' | 'Atrasado';

export type Situacao =
  | 'Pago'
  | 'Atrasado'
  | 'A pagar (sem vencimento)'
  | 'Vence em até 7 dias'
  | 'Vence em 8 a 30 dias'
  | 'Vence depois de 30 dias';

/** Uma parcela "achatada", pronta para listar e somar. */
export interface Titulo {
  chave: string; // id do lançamento + nº da parcela, ou "tao:1", "juros:2027-01"
  lancamentoId?: string;
  numero: number;
  totalParcelas: number;
  fornecedor: string;
  descricao: string;
  categoria: string;
  etapa: string;
  forma: string;
  origem: Origem;
  valor: Centavos;
  emissao?: DataISO;
  vencimento?: DataISO;
  pagamento?: Pagamento;
  automatico?: 'tao' | 'juros';
  /** TAO dada como paga porque a CAIXA a desconta no mesmo dia da liberação (sem registro manual). */
  descontadaNaLiberacao?: boolean;
  estimado: boolean;
}

/** Marcação de um item do Guia da obra. */
export interface RegistroItemGuia {
  /** Dia em que o item foi conferido (sem data = não conferido). */
  feito?: DataISO;
  nota?: string;
  notaEm?: DataISO;
}

export interface EstadoGuia {
  faseAtual?: string;
  itens?: Record<string, RegistroItemGuia>;
}
