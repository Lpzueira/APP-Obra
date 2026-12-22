/**
 * Painel da obra: tudo o que as abas Resumo, Controle de Caixa e Orçamento calculavam.
 * Função pura: recebe o projeto e a data de hoje, devolve os números. Não grava nada.
 */
import { percentualDe, somar, type Centavos } from './dinheiro';
import { mesDe, mesesEntre, somarDias, type DataISO, type MesISO } from './datas';
import {
  avancoMedido,
  avancoPrevistoParaHoje,
  entradasDasLiberacoes,
  liberacoes,
  totalALiberar,
  valorPrevistoDaEtapa,
} from './caixa';
import { mesDoTitulo, origemEfetiva, statusDo, titulosDoProjeto } from './contas';
import { ORIGENS, type Entrada, type Projeto, type Titulo } from './tipos';

export interface Grupo {
  nome: string;
  pago: Centavos;
  aPagar: Centavos;
  total: Centavos;
  /** Fração do total comprometido da obra. */
  participacao: number;
}

export interface GrupoCategoria extends Grupo {
  orcado?: Centavos;
  saldoDoOrcado?: Centavos;
  /** Comprometido ÷ orçado (ex.: 0,97 = 97%). */
  consumoDoOrcado?: number;
}

export interface GrupoEtapa extends Grupo {
  valorDaEtapa?: Centavos;
  percentualDoValorDaEtapa?: number;
  percentualMedido?: number;
}

export interface MesCaixa {
  mes: MesISO;
  situacao: 'Realizado' | 'Mês atual' | 'Previsto';
  entradasRecebidas: Centavos;
  saidasPagas: Centavos;
  saldoRealizado: Centavos;
  saidasAPagar: Centavos;
  entradasPrevistas: Centavos;
  saldoProjetado: Centavos;
}

export interface Contagem {
  quantidade: number;
  valor: Centavos;
}

export interface Resumo {
  hoje: DataISO;
  pago: Centavos;
  aPagar: Centavos; // pendente + atrasado
  atrasado: Centavos;
  comprometido: Centavos;
  orcamentoTotal: Centavos;
  percentualPagoDoOrcamento: number;
  percentualComprometidoDoOrcamento: number;
  /**
   * "Gaveta" da etapa futura (ex.: fundação da etapa 2 do projeto, paga com recurso próprio por fora).
   * Fica fora de TODOS os valores da obra atual: saldo, totais, orçamento, recurso próprio, PLS e Saúde.
   */
  foraDaObra: { pago: Centavos; aPagar: Centavos; etapas: string[] };
  saldoAtual: Centavos;
  saldoProjetado: Centavos;
  liberadoBruto: Centavos;
  saldoALiberar: Centavos;
  taoDasLiberadas: Centavos;
  avancoMedido: number;
  avancoPrevisto: number;
  obraEmDia: boolean;
  recursoProprio: { previsto: Centavos; pago: Centavos; aPagar: Centavos };
  aDefinir: { pago: Centavos; aPagar: Centavos };
  alertas: { atrasadas: Contagem; proximos7Dias: Contagem; proximos30Dias: Contagem };
  porCategoria: GrupoCategoria[];
  porEtapa: GrupoEtapa[];
  porOrigem: Grupo[];
  porMes: { mes: MesISO; pago: Centavos; aPagar: Centavos; total: Centavos; acumulado: Centavos }[];
  semData: { pago: Centavos; aPagar: Centavos };
  caixaMensal: MesCaixa[];
  comparacaoPLS: {
    executadoEstimado: Centavos;
    pagoEmConstrucao: Centavos;
    comprometidoEmConstrucao: Centavos;
    diferenca: Centavos; // pago − executado (positivo = gastou à frente da medição)
  };
}

function agrupar(
  titulos: readonly Titulo[],
  hoje: DataISO,
  chave: (t: Titulo) => string,
  nomes: readonly string[],
  totalGeral: Centavos,
  rotuloOutros: string,
): Grupo[] {
  const mapa = new Map<string, { pago: Centavos; aPagar: Centavos }>();
  for (const t of titulos) {
    const k = nomes.includes(chave(t)) ? chave(t) : rotuloOutros;
    const g = mapa.get(k) ?? { pago: 0, aPagar: 0 };
    if (statusDo(t, hoje) === 'Pago') g.pago += t.valor;
    else g.aPagar += t.valor;
    mapa.set(k, g);
  }
  const linhas = [...nomes, rotuloOutros]
    .filter((n) => n !== rotuloOutros || mapa.has(n))
    .map((nome) => {
      const g = mapa.get(nome) ?? { pago: 0, aPagar: 0 };
      const total = g.pago + g.aPagar;
      return { nome, pago: g.pago, aPagar: g.aPagar, total, participacao: totalGeral ? total / totalGeral : 0 };
    });
  return linhas;
}

/** Gasto de uma etapa paga por fora da obra financiada (não entra no orçamento nem na PLS). */
export function foraDoOrcamento(p: Projeto, t: Titulo): boolean {
  return !!p.etapasForaDoOrcamento?.includes(t.etapa);
}

export interface OpcoesResumo {
  /**
   * Conta também os gastos da "gaveta" (etapas fora da obra atual), como a planilha 2.12 fazia.
   * Usado só para conferir a importação; o app mostra sempre a obra sem a gaveta.
   */
  incluirForaDaObra?: boolean;
}

export function calcularResumo(p: Projeto, hoje: DataISO, opcoes: OpcoesResumo = {}): Resumo {
  const todos = titulosDoProjeto(p, hoje);
  // Gaveta da etapa futura: fica fora de todos os valores da obra atual (saldo, totais, orçamento, PLS…)
  const naGaveta = todos.filter((t) => foraDoOrcamento(p, t));
  const titulos = opcoes.incluirForaDaObra ? todos : todos.filter((t) => !foraDoOrcamento(p, t));
  const c = p.caixa;
  const status = (t: Titulo) => statusDo(t, hoje);
  const soma = (f: (t: Titulo) => boolean) => somar(titulos.filter(f).map((t) => t.valor));

  const pago = soma((t) => status(t) === 'Pago');
  const atrasado = soma((t) => status(t) === 'Atrasado');
  const aPagar = soma((t) => status(t) !== 'Pago');
  const comprometido = pago + aPagar;

  const entradas: Entrada[] = [...p.entradas, ...entradasDasLiberacoes(c, hoje)];
  const recebidas = somar(entradas.filter((e) => e.recebida).map((e) => e.valor));
  const previstas = somar(entradas.filter((e) => !e.recebida).map((e) => e.valor));
  const saldoAtual = c.recursoProprioObra + recebidas - pago;
  const saldoProjetado = saldoAtual + previstas - aPagar;

  const orcado = somar(Object.values(p.orcamentoPorCategoria));
  const orcamentoTotal = orcado > 0 ? orcado : c.recursoProprioObra + totalALiberar(c);

  const libs = liberacoes(c, hoje);
  const liberadoBruto = somar(libs.filter((l) => l.liberada).map((l) => l.bruto));
  const medido = avancoMedido(c);
  const previsto = avancoPrevistoParaHoje(c, hoje);

  const limite7 = somarDias(hoje, 7);
  const limite30 = somarDias(hoje, 30);
  const contar = (f: (t: Titulo) => boolean): Contagem => {
    const l = titulos.filter(f);
    return { quantidade: l.length, valor: somar(l.map((t) => t.valor)) };
  };
  const pendenteAte = (lim: DataISO) => (t: Titulo) =>
    status(t) === 'Pendente' && !!t.vencimento && t.vencimento >= hoje && t.vencimento <= lim;

  // Por categoria, com orçamento
  const porCategoria: GrupoCategoria[] = agrupar(
    titulos, hoje, (t) => t.categoria, p.categorias, comprometido, '(Sem categoria / não listada)',
  ).map((g) => {
    const o = p.orcamentoPorCategoria[g.nome];
    // gastos de etapas fora do orçamento (ex.: etapa futura) não consomem o orçado da categoria
    const noOrcado = g.total - soma((t) => t.categoria === g.nome && foraDoOrcamento(p, t));
    return o === undefined
      ? g
      : { ...g, orcado: o, saldoDoOrcado: o - noOrcado, consumoDoOrcado: o ? noOrcado / o : undefined };
  });

  // Por etapa, comparando com o cronograma
  const porEtapa: GrupoEtapa[] = agrupar(
    titulos, hoje, (t) => t.etapa, p.etapasGasto, comprometido, '(Sem etapa / não listada)',
  ).map((g) => {
    const ec = c.etapas.find((e) => e.nome === g.nome);
    const valorDaEtapa =
      g.nome === c.etapaDoRecursoProprio ? c.recursoProprioObra : ec ? valorPrevistoDaEtapa(c, ec) : undefined;
    return {
      ...g,
      valorDaEtapa,
      percentualDoValorDaEtapa: valorDaEtapa ? g.total / valorDaEtapa : undefined,
      percentualMedido: ec?.percentualMedido,
    };
  });

  const nomesOrigem = Object.values(ORIGENS).filter((o) => o !== ORIGENS.aDefinir);
  const porOrigem = agrupar(
    titulos, hoje, origemEfetiva, [...nomesOrigem, ORIGENS.aDefinir], comprometido, '(Sem origem / não listada)',
  ).filter((g) => g.nome !== ORIGENS.aDefinir || g.total !== 0);

  const daOrigem = (o: string, pagoOuNao: boolean) =>
    soma((t) => !foraDoOrcamento(p, t) && origemEfetiva(t) === o && (status(t) === 'Pago') === pagoOuNao);
  const somaGaveta = (pagos: boolean) => somar(naGaveta.filter((t) => (status(t) === 'Pago') === pagos).map((t) => t.valor));
  const foraPago = somaGaveta(true);
  const foraAPagar = somaGaveta(false);
  // no modo "como a planilha" os gastos da gaveta estão nos totais e saem só do % do orçamento
  const foraNosTotais = opcoes.incluirForaDaObra ? { pago: foraPago, aPagar: foraAPagar } : { pago: 0, aPagar: 0 };

  // Linha do tempo (meses)
  const mesesComDados = [
    ...titulos.map(mesDoTitulo).filter((m): m is MesISO => !!m),
    ...entradas.map((e) => mesDe(e.data)),
  ].sort();
  const mesAtual = mesDe(hoje);
  const meses =
    mesesComDados.length > 0 ? mesesEntre(mesesComDados[0]!, mesesComDados[mesesComDados.length - 1]!) : [];

  const doMes = (m: MesISO, pagos: boolean) =>
    soma((t) => mesDoTitulo(t) === m && (status(t) === 'Pago') === pagos);
  const entradasDoMes = (m: MesISO, rec: boolean) =>
    somar(entradas.filter((e) => e.recebida === rec && mesDe(e.data) === m).map((e) => e.valor));

  let acumulado = 0;
  const porMes = meses.map((mes) => {
    const pg = doMes(mes, true);
    const ap = doMes(mes, false);
    acumulado += pg + ap;
    return { mes, pago: pg, aPagar: ap, total: pg + ap, acumulado };
  });

  let saldoRealizado = c.recursoProprioObra;
  let previstasAcum = 0;
  let aPagarAcum = 0;
  const caixaMensal: MesCaixa[] = meses.map((mes) => {
    const entradasRecebidas = entradasDoMes(mes, true);
    const saidasPagas = doMes(mes, true);
    const saidasAPagar = doMes(mes, false);
    const entradasPrevistas = entradasDoMes(mes, false);
    saldoRealizado += entradasRecebidas - saidasPagas;
    previstasAcum += entradasPrevistas;
    aPagarAcum += saidasAPagar;
    return {
      mes,
      situacao: mes < mesAtual ? 'Realizado' : mes === mesAtual ? 'Mês atual' : 'Previsto',
      entradasRecebidas,
      saidasPagas,
      saldoRealizado,
      saidasAPagar,
      entradasPrevistas,
      saldoProjetado: saldoRealizado + previstasAcum - aPagarAcum,
    };
  });

  const executadoEstimado = somar(
    p.servicosPLS.map((s) => percentualDe(percentualDe(p.valorObraPLS, s.peso), s.percentualExecutado)),
  );
  const ehConstrucao = (t: Titulo) => p.categoriasConstrucao.includes(t.categoria) && !foraDoOrcamento(p, t);
  const pagoEmConstrucao = soma((t) => ehConstrucao(t) && status(t) === 'Pago');

  return {
    hoje,
    pago,
    aPagar,
    atrasado,
    comprometido,
    orcamentoTotal,
    percentualPagoDoOrcamento: orcamentoTotal ? (pago - foraNosTotais.pago) / orcamentoTotal : 0,
    percentualComprometidoDoOrcamento: orcamentoTotal ? (comprometido - foraNosTotais.pago - foraNosTotais.aPagar) / orcamentoTotal : 0,
    foraDaObra: { pago: foraPago, aPagar: foraAPagar, etapas: p.etapasForaDoOrcamento ?? [] },
    saldoAtual,
    saldoProjetado,
    liberadoBruto,
    saldoALiberar: totalALiberar(c) - liberadoBruto,
    taoDasLiberadas: somar(libs.filter((l) => l.liberada).map((l) => l.tao)),
    avancoMedido: medido,
    avancoPrevisto: previsto,
    obraEmDia: medido >= previsto,
    recursoProprio: {
      previsto: c.recursoProprioObra,
      pago: daOrigem(ORIGENS.proprio, true),
      aPagar: daOrigem(ORIGENS.proprio, false),
    },
    aDefinir: { pago: daOrigem(ORIGENS.aDefinir, true), aPagar: daOrigem(ORIGENS.aDefinir, false) },
    alertas: {
      atrasadas: contar((t) => status(t) === 'Atrasado'),
      proximos7Dias: contar(pendenteAte(limite7)),
      proximos30Dias: contar(pendenteAte(limite30)),
    },
    porCategoria,
    porEtapa,
    porOrigem,
    porMes,
    semData: {
      pago: soma((t) => !mesDoTitulo(t) && status(t) === 'Pago'),
      aPagar: soma((t) => !mesDoTitulo(t) && status(t) !== 'Pago'),
    },
    caixaMensal,
    comparacaoPLS: {
      executadoEstimado,
      pagoEmConstrucao,
      comprometidoEmConstrucao: soma(ehConstrucao),
      diferenca: pagoEmConstrucao - executadoEstimado,
    },
  };
}
