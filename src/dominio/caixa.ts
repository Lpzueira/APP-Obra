/**
 * Regras do financiamento CAIXA: liberações por medição (PLS), TAO e juros de obra.
 * Reproduz a aba "Cronograma Físico-Financeiro" e a aba "Juros de Obra" da planilha 2.11.
 */
import { arredondarCentavos, percentualDe, somar, type Centavos } from './dinheiro';
import {
  dia10DoMesSeguinte,
  mesDe,
  mesesEntre,
  primeiroDiaDoMes,
  somarMeses,
  ultimoDiaDoMes,
  type DataISO,
  type MesISO,
} from './datas';
import { ORIGENS, type ConfigCaixa, type Entrada, type EtapaCaixa, type Titulo } from './tipos';

/** Total que a CAIXA libera ao longo da obra: financiamento + FGTS. */
export function totalALiberar(c: ConfigCaixa): Centavos {
  return c.financiamentoObra + c.fgts;
}

function etapasOrdenadas(c: ConfigCaixa): EtapaCaixa[] {
  return [...c.etapas].sort((a, b) => a.numero - b.numero);
}

/**
 * Valor bruto de cada liberação = % (medido, ou previsto se ainda não medido) × total a liberar.
 * A última etapa, enquanto não medida, recebe o que falta para fechar o total
 * (mesma regra da planilha: corrige a diferença quando uma etapa é medida acima/abaixo da curva).
 */
export function valoresBrutosDasLiberacoes(c: ConfigCaixa): Map<number, Centavos> {
  const total = totalALiberar(c);
  const etapas = etapasOrdenadas(c);
  const ultima = etapas[etapas.length - 1];
  const r = new Map<number, Centavos>();
  for (const e of etapas) {
    if (e === ultima && e.percentualMedido === undefined) continue;
    r.set(e.numero, percentualDe(total, e.percentualMedido ?? e.percentualPrevisto));
  }
  if (ultima && ultima.percentualMedido === undefined) {
    r.set(ultima.numero, Math.max(0, total - somar([...r.values()])));
  }
  return r;
}

/** Valor previsto da etapa pela curva da PLS (coluna "Valor previsto da etapa"). */
export function valorPrevistoDaEtapa(c: ConfigCaixa, e: EtapaCaixa): Centavos {
  return percentualDe(totalALiberar(c), e.percentualPrevisto);
}

/** Data usada nas projeções: a da liberação real ou, antes dela, o mês de referência da PLS. */
export function dataUsada(e: EtapaCaixa): DataISO {
  return e.dataLiberacao ?? e.mesReferencia;
}

export interface Liberacao {
  etapa: EtapaCaixa;
  bruto: Centavos;
  recebido: Centavos; // valor real se informado; senão o bruto
  tao: Centavos;
  data: DataISO;
  liberada: boolean;
  status: 'Liberado' | 'Medido – aguardando crédito' | 'Medição atrasada' | 'Previsto';
}

/** TAO de uma liberação: % sobre o valor inteiro ou só sobre a parte do financiamento. */
export function taoDaLiberacao(c: ConfigCaixa, bruto: Centavos): Centavos {
  const total = totalALiberar(c);
  if (c.taoSobreFinanciamento && total > 0) return arredondarCentavos((bruto * c.taoPercentual * c.financiamentoObra) / total);
  return percentualDe(bruto, c.taoPercentual);
}

export function liberacoes(c: ConfigCaixa, hoje: DataISO): Liberacao[] {
  const brutos = valoresBrutosDasLiberacoes(c);
  return etapasOrdenadas(c).map((e) => {
    const bruto = brutos.get(e.numero) ?? 0;
    const liberada = e.dataLiberacao !== undefined;
    const status = liberada
      ? 'Liberado'
      : e.percentualMedido !== undefined
        ? 'Medido – aguardando crédito'
        : e.mesReferencia < hoje
          ? 'Medição atrasada'
          : 'Previsto';
    return {
      etapa: e,
      bruto,
      recebido: e.valorRecebidoReal ?? bruto,
      tao: taoDaLiberacao(c, bruto),
      data: dataUsada(e),
      liberada,
      status,
    };
  });
}

/** Liberações viram entradas de dinheiro (recebidas ou previstas) no controle de caixa. */
export function entradasDasLiberacoes(c: ConfigCaixa, hoje: DataISO): Entrada[] {
  return liberacoes(c, hoje).map((l) => ({
    id: `liberacao:${l.etapa.numero}`,
    data: l.data,
    descricao: `Liberação CAIXA – ${l.etapa.nome} (financiamento + FGTS)`,
    origem: ORIGENS.parcelaCaixa,
    valor: l.recebido,
    recebida: l.liberada,
  }));
}

/** Avanço físico medido pela CAIXA (soma dos % medidos). */
export function avancoMedido(c: ConfigCaixa): number {
  return c.etapas.reduce((s, e) => s + (e.percentualMedido ?? 0), 0);
}

/** Avanço previsto para hoje pela curva da PLS (acumulado da última etapa cujo mês de referência já chegou). */
export function avancoPrevistoParaHoje(c: ConfigCaixa, hoje: DataISO): number {
  let acumulado = 0;
  let resultado = 0;
  for (const e of etapasOrdenadas(c)) {
    acumulado += e.percentualPrevisto;
    if (e.mesReferencia <= hoje) resultado = acumulado;
  }
  return resultado;
}

/** Último mês com liberação prevista ou feita — fim da fase de obra para os juros. */
function ultimoMesDaObra(c: ConfigCaixa): MesISO | undefined {
  const datas = c.etapas.map(dataUsada).sort();
  const ultima = datas[datas.length - 1];
  return ultima ? mesDe(ultima) : undefined;
}

export interface JuroEstimado {
  mesReferencia: MesISO;
  financiamentoLiberadoAcumulado: Centavos;
  valor: Centavos;
  vencimento: DataISO;
}

/**
 * Juros de obra estimados: encargo base + taxa × parte do FINANCIAMENTO já liberada
 * (o FGTS não é dívida, então é descontado proporcionalmente).
 */
export function jurosEstimados(c: ConfigCaixa): JuroEstimado[] {
  const j = c.juros;
  const fim = ultimoMesDaObra(c);
  if (!j || !fim || j.primeiroMesEstimado > fim) return [];
  const total = totalALiberar(c);
  const brutos = valoresBrutosDasLiberacoes(c);
  const proporcaoFinanciamento = total > 0 ? c.financiamentoObra / total : 1;

  return mesesEntre(j.primeiroMesEstimado, fim).map((mes) => {
    const fimDoMes = ultimoDiaDoMes(`${mes}-01`);
    const liberadoAte = somar(
      c.etapas.filter((e) => dataUsada(e) <= fimDoMes).map((e) => brutos.get(e.numero) ?? 0),
    );
    const financiamentoReais = (liberadoAte / 100) * proporcaoFinanciamento;
    const valorReais = financiamentoReais * j.taxaMensal + j.encargoBaseReais;
    return {
      mesReferencia: mes,
      financiamentoLiberadoAcumulado: arredondarCentavos(liberadoAte * proporcaoFinanciamento),
      valor: arredondarCentavos(valorReais * 100),
      vencimento: dia10DoMesSeguinte(`${mes}-01`),
    };
  });
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function mesCurto(mes: MesISO): string {
  return `${MESES_CURTOS[Number(mes.slice(5, 7)) - 1]}/${mes.slice(2, 4)}`;
}

/**
 * Contas geradas sozinhas pelo cronograma: TAO de cada liberação e juros de obra estimados.
 * Antes ficavam em linhas fixas da planilha ligadas por fórmula (frágil); aqui são recalculadas sempre.
 */
export function contasAutomaticas(c: ConfigCaixa, hoje: DataISO): Titulo[] {
  const p = c.padraoContasAutomaticas;
  const reais = c.valoresReaisAutomaticos ?? {};
  const pagos = c.pagamentosAutomaticos ?? {};
  const base = { numero: 1, totalParcelas: 1, fornecedor: p.fornecedor, categoria: p.categoria, forma: p.forma, origem: p.origem };

  // A CAIXA desconta a TAO no MESMO DIA da liberação (confirmado com o gerente em 2026-12-21).
  // Por isso: vencimento = data da liberação, sai do dinheiro liberado (origem Parcela CAIXA)
  // e, depois do crédito, a TAO já conta como paga, sem precisar registrar.
  const noDia = c.taoNoDiaDaLiberacao !== false;
  const taos: Titulo[] = liberacoes(c, hoje).map((l) => {
    const chave = `tao:${l.etapa.numero}`;
    const manual = pagos[chave];
    const automatica = noDia && !manual && l.liberada;
    return {
      ...base,
      ...(noDia ? { origem: ORIGENS.parcelaCaixa } : {}),
      chave,
      descricao: `TAO ${l.etapa.nome} (${(c.taoPercentual * 100).toLocaleString('pt-BR')}% da liberação)`,
      etapa: l.etapa.nome,
      valor: reais[chave] ?? l.tao,
      emissao: l.data,
      vencimento: noDia ? l.data : dia10DoMesSeguinte(l.data),
      ...(manual ? { pagamento: manual } : automatica ? { pagamento: { data: l.etapa.dataLiberacao! }, descontadaNaLiberacao: true } : {}),
      automatico: 'tao',
      estimado: !l.liberada && reais[chave] === undefined,
    };
  });

  const juros: Titulo[] = jurosEstimados(c).map((j) => {
    const chave = `juros:${j.mesReferencia}`;
    const real = reais[chave];
    return {
      ...base,
      chave,
      descricao: `Juros de obra – ref. ${mesCurto(j.mesReferencia)}${real === undefined ? ' (estimado)' : ''}`,
      etapa: p.etapaJuros,
      valor: real ?? j.valor,
      emissao: primeiroDiaDoMes(somarMeses(`${j.mesReferencia}-01`, 1)),
      vencimento: j.vencimento,
      pagamento: pagos[chave],
      automatico: 'juros',
      estimado: real === undefined,
    };
  });

  return [...taos, ...juros];
}
