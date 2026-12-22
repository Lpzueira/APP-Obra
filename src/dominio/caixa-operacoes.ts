/**
 * Operações da aba CAIXA: medição (PLS), crédito da liberação, data prevista e checklist da vistoria.
 * Como em operacoes.ts, cada função devolve um projeto NOVO.
 */
import type { Centavos } from './dinheiro';
import { dataValida, type DataISO } from './datas';
import { ErroOperacao } from './operacoes';
import type { EtapaCaixa, ItemChecklist, Projeto } from './tipos';

const copiar = (p: Projeto): Projeto => structuredClone(p);
const TOLERANCIA = 1e-9;

function acharEtapa(p: Projeto, numero: number): EtapaCaixa {
  const e = p.caixa.etapas.find((x) => x.numero === numero);
  if (!e) throw new ErroOperacao('Etapa não encontrada.');
  return e;
}

/** Soma dos % medidos das etapas ANTERIORES a esta. */
export function medidoAntesDaEtapa(p: Projeto, numero: number): number {
  return p.caixa.etapas.filter((e) => e.numero < numero).reduce((s, e) => s + (e.percentualMedido ?? 0), 0);
}

/**
 * A PLS da CAIXA informa o % ACUMULADO da obra executada. O app guarda quanto ESTA etapa
 * acrescentou: acumulado − o que já foi medido nas etapas anteriores.
 */
export function percentualDaEtapaPeloAcumulado(p: Projeto, numero: number, acumulado: number): number {
  return acumulado - medidoAntesDaEtapa(p, numero);
}

export function registrarMedicao(p: Projeto, numero: number, dados: { data: DataISO; acumulado: number }): Projeto {
  if (!dataValida(dados.data)) throw new ErroOperacao('Informe a data da PLS.');
  if (!(dados.acumulado > 0 && dados.acumulado <= 1 + TOLERANCIA)) throw new ErroOperacao('O % acumulado precisa estar entre 0% e 100%.');
  const anteriores = [...p.caixa.etapas].filter((e) => e.numero < numero).sort((a, b) => a.numero - b.numero);
  if (anteriores.some((e) => e.percentualMedido === undefined)) {
    throw new ErroOperacao('Registre antes a medição das etapas anteriores.');
  }
  const daEtapa = percentualDaEtapaPeloAcumulado(p, numero, dados.acumulado);
  if (daEtapa <= TOLERANCIA) {
    throw new ErroOperacao(`O acumulado precisa ser maior que o já medido (${(medidoAntesDaEtapa(p, numero) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%).`);
  }
  const novo = copiar(p);
  const e = acharEtapa(novo, numero);
  if (novo.caixa.etapas.some((x) => x.numero > numero && x.percentualMedido !== undefined)) {
    throw new ErroOperacao('Uma etapa posterior já tem medição. Desfaça aquela primeiro.');
  }
  e.percentualMedido = Math.round(daEtapa * 1e8) / 1e8;
  e.dataLevantamento = dados.data;
  return novo;
}

export function registrarCredito(p: Projeto, numero: number, dados: { data: DataISO; valorRecebido?: Centavos }): Projeto {
  if (!dataValida(dados.data)) throw new ErroOperacao('Informe a data em que o dinheiro caiu na conta.');
  const novo = copiar(p);
  const e = acharEtapa(novo, numero);
  if (e.percentualMedido === undefined) throw new ErroOperacao('Registre a medição (PLS) antes do crédito.');
  if (dados.valorRecebido !== undefined && !(Number.isInteger(dados.valorRecebido) && dados.valorRecebido > 0)) {
    throw new ErroOperacao('Valor recebido inválido.');
  }
  e.dataLiberacao = dados.data;
  if (dados.valorRecebido !== undefined) e.valorRecebidoReal = dados.valorRecebido;
  else delete e.valorRecebidoReal;
  return novo;
}

/** Desfaz o crédito; se não houver crédito, desfaz a medição. */
export function desfazerEtapa(p: Projeto, numero: number): Projeto {
  const novo = copiar(p);
  const e = acharEtapa(novo, numero);
  if (e.dataLiberacao) {
    delete e.dataLiberacao;
    delete e.valorRecebidoReal;
  } else if (e.percentualMedido !== undefined) {
    if (novo.caixa.etapas.some((x) => x.numero > numero && x.percentualMedido !== undefined)) {
      throw new ErroOperacao('Uma etapa posterior já tem medição. Desfaça aquela primeiro.');
    }
    delete e.percentualMedido;
    delete e.dataLevantamento;
  } else throw new ErroOperacao('Não há nada para desfazer nesta etapa.');
  return novo;
}

export function alterarDataPrevista(p: Projeto, numero: number, data: DataISO): Projeto {
  if (!dataValida(data)) throw new ErroOperacao('Data inválida.');
  const novo = copiar(p);
  acharEtapa(novo, numero).mesReferencia = data;
  return novo;
}

export const CHECKLIST_PADRAO: readonly string[] = [
  'Conferir na PLS o que esta etapa precisa ter pronto',
  'Tirar fotos da obra para a vistoria',
  'Agendar a vistoria com a CAIXA',
  'Registrar a medição no app quando sair a PLS',
];

export function checklistDaEtapa(p: Projeto, numero: number): ItemChecklist[] {
  return p.caixa.checklists?.[String(numero)] ?? CHECKLIST_PADRAO.map((texto) => ({ texto, feito: false }));
}

function comChecklist(p: Projeto, numero: number, f: (itens: ItemChecklist[]) => ItemChecklist[]): Projeto {
  acharEtapa(p, numero);
  const novo = copiar(p);
  novo.caixa.checklists = { ...novo.caixa.checklists, [String(numero)]: f(checklistDaEtapa(novo, numero)) };
  return novo;
}

export function marcarItemChecklist(p: Projeto, numero: number, indice: number, feito: boolean): Projeto {
  return comChecklist(p, numero, (itens) => {
    if (!itens[indice]) throw new ErroOperacao('Item não encontrado.');
    return itens.map((it, i) => (i === indice ? { ...it, feito } : it));
  });
}

export function adicionarItemChecklist(p: Projeto, numero: number, texto: string): Projeto {
  const t = texto.trim();
  if (!t) throw new ErroOperacao('Escreva o item.');
  if (t.length > 200) throw new ErroOperacao('Item muito longo (máximo 200 letras).');
  return comChecklist(p, numero, (itens) => [...itens, { texto: t, feito: false }]);
}

export function removerItemChecklist(p: Projeto, numero: number, indice: number): Projeto {
  return comChecklist(p, numero, (itens) => {
    if (!itens[indice]) throw new ErroOperacao('Item não encontrado.');
    return itens.filter((_, i) => i !== indice);
  });
}
