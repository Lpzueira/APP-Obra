/**
 * Dinheiro sempre em CENTAVOS (número inteiro).
 *
 * Por quê: números "quebrados" no computador (0,1 + 0,2 = 0,30000000000000004)
 * acumulam erros. Guardando R$ 12,34 como 1234 centavos, toda soma é exata.
 */
export type Centavos = number;

/**
 * Arredonda como o ARRED/ROUND do Excel (meio para longe do zero).
 * O toPrecision(15) remove o "ruído" de ponto flutuante antes de arredondar
 * (ex.: 1,005 × 100 = 100,49999999999999 vira 100,5 → 101).
 */
function arredondarInteiro(x: number): number {
  const limpo = Number(Math.abs(x).toPrecision(15));
  return Math.sign(x) * Math.round(limpo);
}

/** Converte reais (ex.: 1234.57) em centavos (123457), arredondando como o Excel. */
export function reaisParaCentavos(reais: number): Centavos {
  if (!Number.isFinite(reais)) throw new Error('Valor em reais inválido');
  return arredondarInteiro(reais * 100);
}

/** Converte centavos em reais (para exibir ou exportar). */
export function centavosParaReais(c: Centavos): number {
  return c / 100;
}

/** Arredonda um cálculo intermediário (em centavos, com casas) para centavos inteiros. */
export function arredondarCentavos(x: number): Centavos {
  if (!Number.isFinite(x)) throw new Error('Cálculo de valor inválido');
  return arredondarInteiro(x);
}

/** Percentual de um valor, arredondado para centavos (ex.: 1,5% de uma liberação). */
export function percentualDe(valor: Centavos, percentual: number): Centavos {
  return arredondarCentavos(valor * percentual);
}

export function somar(valores: readonly Centavos[]): Centavos {
  let total = 0;
  for (const v of valores) total += v;
  return total;
}

/**
 * Divide um total em N parcelas: todas arredondadas para centavos e a ÚLTIMA
 * absorve a diferença — exatamente como a planilha fazia
 * (R$ 1.000,00 em 12x = 11 × 83,33 + 1 × 83,37).
 */
export function dividirEmParcelas(total: Centavos, quantidade: number): Centavos[] {
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 120) {
    throw new Error('Número de parcelas deve ser entre 1 e 120');
  }
  if (!Number.isInteger(total)) throw new Error('Total deve estar em centavos inteiros');
  const base = arredondarCentavos(total / quantidade);
  const parcelas = Array.from({ length: quantidade }, () => base);
  parcelas[quantidade - 1] = total - base * (quantidade - 1);
  return parcelas;
}

const formatoReais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 1234567 → "R$ 12.345,67" */
export function formatarReais(c: Centavos): string {
  // Intl usa espaço não separável; trocamos por espaço normal para facilitar testes/leitura.
  return formatoReais.format(c / 100).replace(/\u00a0/g, ' ');
}

/** 0.1234 → "12,3%" (ou "12,34%" com 2 casas) */
export function formatarPercentual(fracao: number, casas = 1): string {
  return `${(fracao * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
}
