/**
 * Alertas de acompanhamento da obra (pedidos pelo dono em 2026-12-23):
 * 1. falta dinheiro para as contas da semana;
 * 2. saldo negativo previsto nos próximos meses;
 * 3. valor de gasto fora do padrão da categoria (provável erro de digitação);
 * 4. liberação da próxima etapa em risco (usa o andamento estimado entre as PLS);
 * 5. mão de obra paga à frente do andamento da obra.
 * Funções puras: recebem o projeto e a data de hoje e devolvem números já prontos.
 */
import { formatarPercentual as pct, somar, type Centavos } from './dinheiro';
import { diferencaEmDias, mesDe, somarDias, somarMeses, type DataISO, type MesISO } from './datas';
import { statusDo, titulosDoProjeto } from './contas';
import { calcularResumo, foraDoOrcamento, type Resumo } from './resumo';
import type { AndamentoEstimado, EtapaCaixa, Projeto } from './tipos';
import { ErroOperacao } from './operacoes';

const etapasEmOrdem = (p: Projeto): EtapaCaixa[] => [...p.caixa.etapas].sort((a, b) => a.numero - b.numero);

// ------------------------------------------------------------------ andamento

/** Acumulado medido pela CAIXA até a data (soma dos % medidos com PLS até ela). */
export function medidoAte(p: Projeto, data: DataISO): { percentual: number; data?: DataISO } {
  let percentual = 0;
  let ultima: DataISO | undefined;
  for (const e of etapasEmOrdem(p)) {
    if (e.percentualMedido === undefined) continue;
    const d = e.dataLevantamento ?? e.dataLiberacao ?? e.mesReferencia;
    if (d > data) continue;
    percentual += e.percentualMedido;
    if (!ultima || d > ultima) ultima = d;
  }
  return { percentual, ...(ultima ? { data: ultima } : {}) };
}

/** Estimativas em ordem de data (a mais antiga primeiro). */
export function andamentosOrdenados(p: Projeto): AndamentoEstimado[] {
  return [...(p.andamentoEstimado ?? [])].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
}

/**
 * Andamento da obra numa data: a medição da CAIXA ou, se for mais nova, a última estimativa.
 * `fonte` diz de onde veio o número.
 */
export function andamentoNaData(p: Projeto, data: DataISO): { percentual: number; data?: DataISO; fonte: 'medicao' | 'estimativa' } {
  const m = medidoAte(p, data);
  const est = andamentosOrdenados(p).filter((a) => a.data <= data).at(-1);
  if (est && (!m.data || est.data >= m.data)) return { percentual: est.percentual, data: est.data, fonte: 'estimativa' };
  return { percentual: m.percentual, ...(m.data ? { data: m.data } : {}), fonte: 'medicao' };
}

/** Valida e grava uma estimativa (substitui a do mesmo dia). */
export function registrarAndamento(p: Projeto, data: DataISO, percentual: number): Projeto {
  if (!(percentual > 0 && percentual <= 1)) throw new ErroOperacao('Informe um percentual entre 0% e 100%.');
  const medido = medidoAte(p, data).percentual;
  if (percentual + 1e-9 < medido) throw new ErroOperacao(`A CAIXA já mediu ${pct(medido, 2)}. A estimativa não pode ser menor que isso.`);
  const lista = (p.andamentoEstimado ?? []).filter((a) => a.data !== data);
  return { ...p, andamentoEstimado: [...lista, { data, percentual }] };
}

export function removerAndamento(p: Projeto, data: DataISO): Projeto {
  return { ...p, andamentoEstimado: (p.andamentoEstimado ?? []).filter((a) => a.data !== data) };
}

// ------------------------------------------------------------------ ① contas da semana

export interface AlertaContasSemana {
  ate: DataISO;
  total: Centavos;
  saldo: Centavos;
  falta: Centavos;
  quantidade: number;
}

/** Contas atrasadas + as que vencem em 7 dias, comparadas com o saldo de hoje. */
export function alertaContasSemana(p: Projeto, hoje: DataISO, r: Resumo = calcularResumo(p, hoje)): AlertaContasSemana | undefined {
  const ate = somarDias(hoje, 7);
  const contas = titulosDoProjeto(p, hoje).filter(
    (t) => !foraDoOrcamento(p, t) && statusDo(t, hoje) !== 'Pago' && !!t.vencimento && t.vencimento <= ate,
  );
  const total = somar(contas.map((t) => t.valor));
  const saldo = r.saldoAtual;
  if (!contas.length || total <= saldo) return undefined;
  return { ate, total, saldo, falta: total - Math.max(0, saldo), quantidade: contas.length };
}

// ------------------------------------------------------------------ ② saldo negativo previsto

export interface AlertaSaldoNegativo {
  mes: MesISO;
  saldo: Centavos;
  semanas: number;
}

/** Primeiro mês dos próximos 6 (contando o atual) em que o saldo previsto fica negativo. */
export function alertaSaldoNegativo(hoje: DataISO, r: Resumo, meses = 6): AlertaSaldoNegativo | undefined {
  const atual = mesDe(hoje);
  const ultimo = mesDe(somarMeses(`${atual}-01`, meses - 1));
  const futuros = r.caixaMensal.filter((m) => m.mes >= atual && m.mes <= ultimo);
  const neg = futuros.find((m) => m.saldoProjetado < 0);
  if (!neg) return undefined;
  const dias = Math.max(0, diferencaEmDias(hoje, `${neg.mes}-01`));
  return { mes: neg.mes, saldo: neg.saldoProjetado, semanas: Math.floor(dias / 7) };
}

// ------------------------------------------------------------------ ③ valor fora do padrão

export interface ValorForaDoPadrao {
  categoria: string;
  valor: Centavos;
  comum: Centavos;
  maior: Centavos;
  vezes: number;
}

export const FORA_DO_PADRAO = { minimoLancamentos: 5, vezes: 4, valorMinimo: 3_000_00 } as const;

/**
 * Compara o valor total de uma compra com o valor comum (mediana) das compras da mesma categoria.
 * Avisa só quando é pelo menos 4 vezes o comum e passa de R$ 3.000 — sinal de zero a mais.
 */
export function valorForaDoPadrao(p: Projeto, categoria: string, valor: Centavos, ignorarId?: string): ValorForaDoPadrao | undefined {
  if (valor <= FORA_DO_PADRAO.valorMinimo) return undefined;
  const fora = new Set(p.etapasForaDoOrcamento ?? []);
  const valores = p.lancamentos
    .filter((l) => l.categoria === categoria && l.id !== ignorarId && !fora.has(l.etapa ?? ''))
    .map((l) => somar(l.parcelas.map((x) => x.valor)))
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  if (valores.length < FORA_DO_PADRAO.minimoLancamentos) return undefined;
  const meio = Math.floor(valores.length / 2);
  const comum = valores.length % 2 ? valores[meio]! : Math.round((valores[meio - 1]! + valores[meio]!) / 2);
  if (!comum || valor < comum * FORA_DO_PADRAO.vezes) return undefined;
  return { categoria, valor, comum, maior: valores.at(-1)!, vezes: Math.round(valor / comum) };
}

// ------------------------------------------------------------------ ④ liberação em risco

export interface AlertaLiberacao {
  etapa: string;
  dataPrevista: DataISO;
  diasAte: number;
  meta: number;
  /** Último andamento conhecido (medição ou estimativa). */
  atual: number;
  atualEm?: DataISO;
  fonte: 'medicao' | 'estimativa';
  /** Andamento previsto para a data da medição, pelo ritmo entre os dois últimos pontos. */
  previsto?: number;
  /** 'risco': não deve chegar à meta · 'sem-estimativa': falta informar o andamento · 'ok'. */
  situacao: 'risco' | 'sem-estimativa' | 'ok';
}

export const ANDAMENTO = { diasParaPedirEstimativa: 30, estimativaVelhaDias: 14 } as const;

export function alertaLiberacao(p: Projeto, hoje: DataISO): AlertaLiberacao | undefined {
  const etapas = etapasEmOrdem(p);
  const proxima = etapas.find((e) => e.percentualMedido === undefined && !e.dataLiberacao);
  if (!proxima) return undefined;
  // meta acumulada: tudo o que já foi medido + o previsto das etapas ainda não medidas até a próxima
  let meta = 0;
  for (const e of etapas) {
    meta += e.percentualMedido ?? e.percentualPrevisto;
    if (e === proxima) break;
  }
  const diasAte = diferencaEmDias(hoje, proxima.mesReferencia);
  const agora = andamentoNaData(p, hoje);
  const base = { etapa: proxima.nome, dataPrevista: proxima.mesReferencia, diasAte, meta, atual: agora.percentual, fonte: agora.fonte, ...(agora.data ? { atualEm: agora.data } : {}) };

  if (agora.percentual + 1e-9 >= meta) return { ...base, situacao: 'ok' };

  const semEstimativaRecente =
    agora.fonte !== 'estimativa' || !agora.data || diferencaEmDias(agora.data, hoje) > ANDAMENTO.estimativaVelhaDias;
  if (semEstimativaRecente) {
    return { ...base, situacao: diasAte <= ANDAMENTO.diasParaPedirEstimativa ? 'sem-estimativa' : 'ok' };
  }

  // ritmo: entre o ponto anterior (estimativa ou medição) e o atual
  const pontos = [
    ...etapas
      .filter((e) => e.percentualMedido !== undefined)
      .map((e) => ({ data: e.dataLevantamento ?? e.dataLiberacao ?? e.mesReferencia })),
  ]
    .map((x) => ({ data: x.data, percentual: medidoAte(p, x.data).percentual }))
    .concat(andamentosOrdenados(p))
    .filter((x) => x.data < agora.data!)
    .sort((a, b) => (a.data < b.data ? -1 : 1));
  const anterior = pontos.at(-1);
  let previsto: number | undefined;
  if (anterior) {
    const dias = diferencaEmDias(anterior.data, agora.data!);
    if (dias > 0) {
      const porDia = Math.max(0, (agora.percentual - anterior.percentual) / dias);
      previsto = Math.min(1, agora.percentual + porDia * Math.max(0, diferencaEmDias(agora.data!, proxima.mesReferencia)));
    }
  }
  const risco = previsto === undefined ? diasAte <= 7 : previsto + 1e-9 < meta;
  return { ...base, ...(previsto !== undefined ? { previsto } : {}), situacao: risco ? 'risco' : 'ok' };
}

// ------------------------------------------------------------------ ⑤ mão de obra à frente

export interface AlertaMaoDeObra {
  categoria: string;
  consumo: number;
  obra: number;
  fonteObra: 'medicao' | 'estimativa';
  diferenca: number;
  /** Diferença 4 semanas atrás (se havia dados). */
  diferencaAntes?: number;
}

export const MAO_DE_OBRA = { margem: 0.1, semanas: 4 } as const;

const ehMaoDeObra = (nome: string) => /m[aã]o\s*de\s*obra/i.test(nome);

function consumoAte(p: Projeto, categoria: string, data: DataISO, hoje: DataISO): number {
  const orcado = p.orcamentoPorCategoria[categoria] ?? 0;
  if (!orcado) return 0;
  const pago = somar(
    titulosDoProjeto(p, hoje)
      .filter((t) => t.categoria === categoria && !foraDoOrcamento(p, t) && !!t.pagamento && t.pagamento.data <= data)
      .map((t) => t.valor),
  );
  return pago / orcado;
}

export function alertaMaoDeObra(p: Projeto, hoje: DataISO): AlertaMaoDeObra | undefined {
  const categoria = p.categorias.find(ehMaoDeObra) ?? Object.keys(p.orcamentoPorCategoria).find(ehMaoDeObra);
  if (!categoria || !p.orcamentoPorCategoria[categoria]) return undefined;
  const obra = andamentoNaData(p, hoje);
  const consumo = consumoAte(p, categoria, hoje, hoje);
  const diferenca = consumo - obra.percentual;
  if (diferenca < MAO_DE_OBRA.margem) return undefined;
  const antes = somarDias(hoje, -7 * MAO_DE_OBRA.semanas);
  const obraAntes = andamentoNaData(p, antes);
  const consumoAntes = consumoAte(p, categoria, antes, hoje);
  const temAntes = obraAntes.data !== undefined || consumoAntes > 0;
  return {
    categoria,
    consumo,
    obra: obra.percentual,
    fonteObra: obra.fonte,
    diferenca,
    ...(temAntes ? { diferencaAntes: consumoAntes - obraAntes.percentual } : {}),
  };
}

/** Texto curto da tendência da mão de obra (usado nas telas). */
export function tendenciaMaoDeObra(a: AlertaMaoDeObra): string {
  if (a.diferencaAntes === undefined) return '';
  const pontos = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1).replace('.', ',')} pontos`;
  const delta = a.diferenca - a.diferencaAntes;
  const rumo = delta > 0.01 ? 'está aumentando' : delta < -0.01 ? 'está diminuindo' : 'está estável';
  return `Há ${MAO_DE_OBRA.semanas} semanas eram ${pontos(a.diferencaAntes)}: ${rumo}.`;
}

