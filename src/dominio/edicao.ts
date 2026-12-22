/**
 * Etapa 8: editar gastos já lançados e registrar dinheiro que entra (aportes, ajuste de saldo).
 * Como nas outras operações, cada função devolve um projeto NOVO e valida antes de mudar.
 */
import type { Centavos } from './dinheiro';
import { dataValida, type DataISO } from './datas';
import { validarLancamento } from './contas';
import { ErroOperacao, novoId } from './operacoes';
import { calcularResumo } from './resumo';
import { ORIGENS, type Entrada, type Lancamento, type Origem, type Projeto } from './tipos';

const copiar = (p: Projeto): Projeto => structuredClone(p);

// ------------------------------------------------------------------ editar gasto

/** Campos do lançamento que podem ser corrigidos (valem para todas as parcelas). */
export interface CamposLancamento {
  fornecedor: string;
  descricao: string;
  categoria: string;
  etapa: string;
  forma: string;
  origem: Origem;
  emissao?: DataISO;
  observacoes?: string;
}

/** Correção de UMA parcela: valor e vencimento. */
export interface CamposParcela {
  valor: Centavos;
  vencimento?: DataISO;
}

/**
 * Corrige um gasto. `parcela` (opcional) corrige valor/vencimento de uma parcela.
 * Pagamentos já registrados são mantidos.
 */
export function editarLancamento(
  p: Projeto,
  id: string,
  campos: CamposLancamento,
  parcela?: { numero: number } & CamposParcela,
): Projeto {
  const novo = copiar(p);
  const l = novo.lancamentos.find((x) => x.id === id);
  if (!l) throw new ErroOperacao('Lançamento não encontrado.');
  const editado: Lancamento = {
    ...l,
    fornecedor: campos.fornecedor.trim(),
    descricao: campos.descricao.trim() || campos.fornecedor.trim(),
    categoria: campos.categoria,
    etapa: campos.etapa,
    forma: campos.forma,
    origem: campos.origem,
  };
  delete editado.emissao;
  delete editado.observacoes;
  if (campos.emissao) editado.emissao = campos.emissao;
  if (campos.observacoes?.trim()) editado.observacoes = campos.observacoes.trim();
  if (parcela) {
    const parc = editado.parcelas.find((x) => x.numero === parcela.numero);
    if (!parc) throw new ErroOperacao('Parcela não encontrada.');
    parc.valor = parcela.valor;
    if (parcela.vencimento) parc.vencimento = parcela.vencimento;
    else delete parc.vencimento;
  }
  const erros = validarLancamento(editado);
  if (erros.length) throw new ErroOperacao(erros.join(' '));
  novo.lancamentos[novo.lancamentos.indexOf(l)] = editado;
  return novo;
}

// ------------------------------------------------------------------ entradas de dinheiro

export interface NovaEntrada {
  data: DataISO;
  descricao: string;
  origem: Origem;
  valor: Centavos;
  recebida: boolean;
}

function validarEntrada(e: NovaEntrada): void {
  if (!dataValida(e.data)) throw new ErroOperacao('Informe uma data válida.');
  if (!e.descricao.trim()) throw new ErroOperacao('Descreva a entrada (ex.: Depósito do salário).');
  if (!Number.isInteger(e.valor) || e.valor === 0) throw new ErroOperacao('Informe o valor.');
  if (e.origem === ORIGENS.aDefinir) throw new ErroOperacao('Escolha de onde veio o dinheiro.');
}

export function adicionarEntrada(p: Projeto, e: NovaEntrada, id = `E-${novoId().slice(2)}`): Projeto {
  validarEntrada(e);
  const novo = copiar(p);
  novo.entradas.push({ id, ...e, descricao: e.descricao.trim() });
  return novo;
}

export function editarEntrada(p: Projeto, id: string, e: NovaEntrada): Projeto {
  validarEntrada(e);
  const novo = copiar(p);
  const i = novo.entradas.findIndex((x) => x.id === id);
  if (i < 0) throw new ErroOperacao('Entrada não encontrada.');
  novo.entradas[i] = { id, ...e, descricao: e.descricao.trim() };
  return novo;
}

export function excluirEntrada(p: Projeto, id: string): Projeto {
  if (!p.entradas.some((x) => x.id === id)) throw new ErroOperacao('Entrada não encontrada.');
  const novo = copiar(p);
  novo.entradas = novo.entradas.filter((x) => x.id !== id);
  return novo;
}

export const DESCRICAO_AJUSTE = 'Ajuste de saldo (conferido com o banco)';

/** Diferença entre o saldo do banco e o saldo do app (positivo = o banco tem mais). */
export function diferencaDeSaldo(p: Projeto, saldoNoBanco: Centavos, hoje: DataISO): Centavos {
  return saldoNoBanco - calcularResumo(p, hoje).saldoAtual;
}

/**
 * Acerta o saldo do app com o do banco, lançando a diferença como uma entrada de ajuste
 * (negativa quando o banco tem menos). Fica registrada e pode ser excluída depois.
 */
export function acertarSaldo(p: Projeto, saldoNoBanco: Centavos, data: DataISO, hoje: DataISO): { projeto: Projeto; diferenca: Centavos } {
  if (!Number.isInteger(saldoNoBanco)) throw new ErroOperacao('Informe o saldo do banco.');
  const diferenca = diferencaDeSaldo(p, saldoNoBanco, hoje);
  if (diferenca === 0) throw new ErroOperacao('O saldo do app já é igual ao do banco.');
  const projeto = adicionarEntrada(p, { data, descricao: DESCRICAO_AJUSTE, origem: ORIGENS.proprio, valor: diferenca, recebida: true });
  return { projeto, diferenca };
}

/** Entradas lançadas à mão, das mais recentes para as mais antigas. */
export function entradasOrdenadas(p: Projeto): Entrada[] {
  return [...p.entradas].sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
}

// ---------------------------------------------------------------- gaveta da etapa futura

/**
 * "Incorporar à obra": traz os gastos da gaveta (ex.: fundação da etapa 2, paga com recurso próprio
 * por fora) para a etapa da obra escolhida. Como esse dinheiro nunca passou pelo caixa da obra,
 * o que já foi pago entra junto como aporte de recurso próprio: o saldo da obra não muda.
 * O que ainda está a pagar vira conta a pagar da obra.
 */
export function incorporarGaveta(p: Projeto, etapaGaveta: string, etapaDestino: string, hoje: DataISO): { projeto: Projeto; aporte: Centavos; lancamentos: number } {
  if (!p.etapasForaDoOrcamento?.includes(etapaGaveta)) throw new ErroOperacao('Essa etapa não está na gaveta.');
  if (!p.etapasGasto.includes(etapaDestino) || p.etapasForaDoOrcamento.includes(etapaDestino)) {
    throw new ErroOperacao('Escolha uma etapa da obra para receber os gastos.');
  }
  const copia = structuredClone(p);
  const daGaveta = copia.lancamentos.filter((l) => l.etapa === etapaGaveta);
  if (!daGaveta.length) throw new ErroOperacao('A gaveta está vazia.');
  let aporte = 0;
  for (const l of daGaveta) {
    l.etapa = etapaDestino;
    for (const parc of l.parcelas) if (parc.pagamento) aporte += parc.valor;
  }
  if (aporte > 0) {
    copia.entradas.push({
      id: `E-${novoId().slice(2)}`,
      data: hoje,
      descricao: `Recurso próprio já pago em "${etapaGaveta}" (incorporado à obra)`,
      origem: ORIGENS.proprio,
      valor: aporte,
      recebida: true,
    });
  }
  return { projeto: copia, aporte, lancamentos: daGaveta.length };
}
