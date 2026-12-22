/**
 * O que a TELA INICIAL mostra, já calculado (sem HTML). Função pura e testável.
 */
import {
  calcularResumo,
  foraDoOrcamento,
  diferencaEmDias,
  formatarReais as reais,
  liberacoes,
  somarDias,
  statusDo,
  titulosDoProjeto,
  totalALiberar,
  valorPrevistoDaEtapa,
  type Centavos,
  type DataISO,
  type Projeto,
  type Resumo,
} from '../dominio';

export type Tom = 'ok' | 'atencao' | 'problema' | 'info';

export interface ContaProxima {
  chave: string;
  titulo: string;
  detalhe: string;
  valor: Centavos;
  vencimento: DataISO;
  atrasada: boolean;
}

export interface Aviso {
  tom: Tom;
  titulo: string;
  texto: string;
}

export interface Painel {
  hoje: DataISO;
  resumo: Resumo;
  barras: {
    obraExecutada: number;
    previstoParaHoje: number;
    liberadoCaixa: number;
    orcamentoPago: number;
    orcamentoComprometido: number;
  };
  situacaoObra: { tom: Tom; texto: string };
  /** Contas atrasadas + as que vencem nos próximos 7 dias, da mais antiga para a mais nova. */
  proximas: ContaProxima[];
  proximasTotal: Centavos;
  avisos: Aviso[];
}

const LIMITE_ORCAMENTO = 0.9;

export function montarPainel(p: Projeto, hoje: DataISO): Painel {
  const r = calcularResumo(p, hoje);
  const totalCaixa = totalALiberar(p.caixa);

  const limite = somarDias(hoje, 7);
  const proximas: ContaProxima[] = titulosDoProjeto(p, hoje)
    .filter((t) => !foraDoOrcamento(p, t)) // a gaveta da etapa futura tem tela própria
    .filter((t) => statusDo(t, hoje) !== 'Pago' && !!t.vencimento && t.vencimento <= limite)
    .sort((a, b) => (a.vencimento! < b.vencimento! ? -1 : a.vencimento! > b.vencimento! ? 1 : 0))
    .map((t) => ({
      chave: t.chave,
      titulo: t.fornecedor || t.descricao,
      detalhe: [t.descricao, t.totalParcelas > 1 ? `parcela ${t.numero}/${t.totalParcelas}` : '']
        .filter(Boolean)
        .join(' · '),
      valor: t.valor,
      vencimento: t.vencimento!,
      atrasada: statusDo(t, hoje) === 'Atrasado',
    }));

  const avisos: Aviso[] = [];
  const { atrasadas } = r.alertas;
  if (atrasadas.quantidade > 0) {
    avisos.push({
      tom: 'problema',
      titulo: `${atrasadas.quantidade} conta${atrasadas.quantidade > 1 ? 's' : ''} atrasada${atrasadas.quantidade > 1 ? 's' : ''}`,
      texto: `Total de ${reais(atrasadas.valor)} vencido e ainda sem data de pagamento.`,
    });
  }
  const rp = r.recursoProprio;
  if (rp.previsto > 0 && rp.pago > rp.previsto) {
    avisos.push({
      tom: 'atencao',
      titulo: 'Recurso próprio acima do previsto',
      texto: `Já saiu ${reais(rp.pago)} do seu bolso; o contrato previa ${reais(rp.previsto)}.` +
        (r.aDefinir.aPagar > 0 ? ` Há ainda ${reais(r.aDefinir.aPagar)} a pagar com origem "a definir".` : ''),
    });
  }
  const estouradas = r.porCategoria
    .filter((g) => g.consumoDoOrcado !== undefined && g.consumoDoOrcado >= LIMITE_ORCAMENTO)
    .sort((a, b) => b.consumoDoOrcado! - a.consumoDoOrcado!);
  if (estouradas.length) {
    avisos.push({
      tom: 'atencao',
      titulo: estouradas.length > 1 ? `${estouradas.length} categorias passaram de 90% do orçado` : '1 categoria passou de 90% do orçado',
      texto: estouradas.map((g) => `${g.nome} (${Math.round(g.consumoDoOrcado! * 100)}%)`).join(', ') + '.',
    });
  }
  const proxima = liberacoes(p.caixa, hoje).find((l) => !l.liberada);
  if (proxima) {
    const e = proxima.etapa;
    const dias = diferencaEmDias(hoje, e.mesReferencia);
    const quando = dias > 1 ? `em ${dias} dias` : dias === 1 ? 'amanhã' : dias === 0 ? 'hoje' : `atrasada há ${-dias} dias`;
    avisos.push({
      tom: dias < 0 ? 'atencao' : 'info',
      titulo: `Próxima medição da CAIXA ${quando}`,
      texto: `${e.nome}, prevista para ${dataCurta(e.mesReferencia)}. Meta: ${Math.round(e.percentualPrevisto * 100)}% da obra, cerca de ${reais(valorPrevistoDaEtapa(p.caixa, e))}.`,
    });
  }

  const diferenca = r.avancoMedido - r.avancoPrevisto;
  const situacaoObra: Painel['situacaoObra'] =
    Math.abs(diferenca) < 0.005
      ? { tom: 'ok', texto: 'Em dia' }
      : diferenca > 0
        ? { tom: 'ok', texto: 'Adiantada' }
        : { tom: 'atencao', texto: 'Atrasada' };

  return {
    hoje,
    resumo: r,
    barras: {
      obraExecutada: r.avancoMedido,
      previstoParaHoje: r.avancoPrevisto,
      liberadoCaixa: totalCaixa ? r.liberadoBruto / totalCaixa : 0,
      orcamentoPago: r.percentualPagoDoOrcamento,
      orcamentoComprometido: r.percentualComprometidoDoOrcamento,
    },
    situacaoObra,
    proximas,
    proximasTotal: proximas.reduce((s, c) => s + c.valor, 0),
    avisos,
  };
}


const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function dataCurta(d: DataISO): string {
  const [, m, dia] = d.split('-');
  return `${Number(dia)}/${MESES[Number(m) - 1]}`;
}
