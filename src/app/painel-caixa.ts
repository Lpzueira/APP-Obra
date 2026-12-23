/** O que a aba CAIXA mostra, já calculado (sem HTML). */
import {
  alertaLiberacao,
  andamentosOrdenados,
  formatarPercentual,
  type AlertaLiberacao,
  type AndamentoEstimado,
  checklistDaEtapa,
  liberacoes,
  somarMeses,
  statusDo,
  titulosDoProjeto,
  totalALiberar,
  type Centavos,
  type DataISO,
  type ItemChecklist,
  type Liberacao,
  type MesISO,
  type Projeto,
} from '../dominio';
import type { Tom } from './painel';

export interface EtapaVista {
  numero: number;
  nome: string;
  situacao: 'liberada' | 'aguardando' | 'atrasada' | 'proxima' | 'futura';
  tom: Tom;
  rotulo: string;
  dataPrevista: DataISO;
  dataPLS?: DataISO;
  dataCredito?: DataISO;
  percentualMeta: number;
  percentualMedido?: number;
  /** % acumulado da obra ao fim desta etapa (medido, se houver). */
  acumulado: number;
  valor: Centavos;
  recebido?: Centavos;
  /** TAO real (se informada) ou estimada; a CAIXA desconta no dia da liberação. */
  tao: Centavos;
  /** O que sobra na conta: (recebido ou previsto) − TAO. */
  liquido: Centavos;
}

export interface JuroVisto {
  mes: MesISO;
  valor: Centavos;
  real: boolean;
  pago: boolean;
}

export interface PainelCaixa {
  total: Centavos;
  liberado: Centavos;
  recebido: Centavos;
  /** Soma do líquido de todas as etapas (total − TAOs). */
  liquidoTotal: Centavos;
  /** Líquido do que já foi recebido. */
  liquidoRecebido: Centavos;
  /** Texto de como a TAO é calculada. */
  regraTao: string;
  financiamento: Centavos;
  fgts: Centavos;
  etapas: EtapaVista[];
  proxima?: EtapaVista;
  checklist: ItemChecklist[];
  juros: JuroVisto[];
  jurosTotal: Centavos;
  jurosMaior: Centavos;
  /** Andamento estimado entre as PLS e a comparação com a meta da próxima medição. */
  andamento?: { situacao: AlertaLiberacao; ultima?: AndamentoEstimado };
}

const ROTULO: Record<EtapaVista['situacao'], [string, Tom]> = {
  liberada: ['Liberada', 'ok'],
  aguardando: ['Medida · aguardando crédito', 'info'],
  atrasada: ['Medição atrasada', 'atencao'],
  proxima: ['Próxima', 'info'],
  futura: ['Prevista', 'info'],
};

export function montarCaixa(p: Projeto, hoje: DataISO): PainelCaixa {
  const libs = liberacoes(p.caixa, hoje);
  const primeiraAberta = libs.find((l) => !l.liberada && l.etapa.percentualMedido === undefined);

  // acumulado: o que já foi medido + a meta das etapas ainda não medidas
  let acumulado = 0;
  const etapas = libs.map((l: Liberacao): EtapaVista => {
    const e = l.etapa;
    acumulado += e.percentualMedido ?? e.percentualPrevisto;
    const situacao: EtapaVista['situacao'] = l.liberada
      ? 'liberada'
      : e.percentualMedido !== undefined
        ? 'aguardando'
        : e.mesReferencia < hoje
          ? 'atrasada'
          : l === primeiraAberta
            ? 'proxima'
            : 'futura';
    const [rotulo, tom] = ROTULO[situacao];
    const v: EtapaVista = {
      numero: e.numero,
      nome: e.nome,
      situacao,
      tom,
      rotulo,
      dataPrevista: e.mesReferencia,
      percentualMeta: e.percentualPrevisto,
      acumulado,
      valor: l.bruto,
      tao: p.caixa.valoresReaisAutomaticos?.[`tao:${e.numero}`] ?? l.tao,
      liquido: 0,
    };
    if (e.dataLevantamento) v.dataPLS = e.dataLevantamento;
    if (e.dataLiberacao) v.dataCredito = e.dataLiberacao;
    if (e.percentualMedido !== undefined) v.percentualMedido = e.percentualMedido;
    if (l.liberada) v.recebido = l.recebido;
    v.liquido = (v.recebido ?? v.valor) - v.tao;
    return v;
  });

  const proxima = etapas.find((e) => e.situacao === 'aguardando' || e.situacao === 'atrasada' || e.situacao === 'proxima');

  // Juros: estimados/automáticos do app + cobranças reais lançadas à mão (ex.: importadas da planilha)
  const titulos = titulosDoProjeto(p, hoje);
  const juros: JuroVisto[] = [];
  for (const t of titulos) {
    const pago = statusDo(t, hoje) === 'Pago';
    if (t.automatico === 'juros') {
      juros.push({ mes: t.chave.slice('juros:'.length), valor: t.valor, real: !t.estimado, pago });
    } else if (!t.automatico && /juros de obra/i.test(`${t.descricao} ${t.fornecedor}`) && t.vencimento) {
      // cobrado no dia 10 do mês seguinte ao de referência
      juros.push({ mes: somarMeses(t.vencimento, -1).slice(0, 7), valor: t.valor, real: true, pago });
    }
  }
  juros.sort((a, b) => (a.mes < b.mes ? -1 : a.mes > b.mes ? 1 : 0));

  return {
    total: totalALiberar(p.caixa),
    liberado: libs.filter((l) => l.liberada).reduce((s, l) => s + l.bruto, 0),
    recebido: libs.filter((l) => l.liberada).reduce((s, l) => s + l.recebido, 0),
    liquidoTotal: etapas.reduce((s, e) => s + e.liquido, 0),
    regraTao: `${formatarPercentual(p.caixa.taoPercentual, 1)}${p.caixa.taoSobreFinanciamento ? ' só da parte do financiamento' : ' da liberação'}`,
    liquidoRecebido: etapas.filter((e) => e.situacao === 'liberada').reduce((s, e) => s + e.liquido, 0),
    financiamento: p.caixa.financiamentoObra,
    fgts: p.caixa.fgts,
    etapas,
    ...(proxima ? { proxima } : {}),
    checklist: proxima ? checklistDaEtapa(p, proxima.numero) : [],
    juros,
    jurosTotal: juros.reduce((s, j) => s + j.valor, 0),
    jurosMaior: Math.max(0, ...juros.map((j) => j.valor)),
    ...andamentoDaCaixa(p, hoje),
  };
}

function andamentoDaCaixa(p: Projeto, hoje: DataISO): Pick<PainelCaixa, 'andamento'> {
  const situacao = alertaLiberacao(p, hoje);
  if (!situacao) return {};
  const ultima = andamentosOrdenados(p).at(-1);
  return { andamento: { situacao, ...(ultima ? { ultima } : {}) } };
}
