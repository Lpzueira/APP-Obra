import {
  ORIGENS,
  avancoMedido,
  avancoPrevistoParaHoje,
  calcularResumo,
  contasAutomaticas,
  jurosEstimados,
  liberacoes,
  valoresBrutosDasLiberacoes,
} from '../src/dominio';
import { projetoExemplo } from './exemplo';

const HOJE = '2030-02-01';

describe('liberações da CAIXA', () => {
  it('usa o % medido; a última etapa fecha o total', () => {
    const c = projetoExemplo().caixa;
    // total 100.000,00: etapa 1 medida 42% (acima dos 40% previstos)
    expect([...valoresBrutosDasLiberacoes(c).values()]).toEqual([42_000_00, 40_000_00, 18_000_00]);
  });

  it('quando a última etapa é medida, usa o % dela', () => {
    const c = projetoExemplo().caixa;
    c.etapas[2]!.percentualMedido = 0.19;
    expect(valoresBrutosDasLiberacoes(c).get(3)).toBe(19_000_00);
  });

  it('status de cada liberação e TAO de 1,5%', () => {
    const c = projetoExemplo().caixa;
    c.etapas[1]!.percentualMedido = 0.38;
    const l = liberacoes(c, '2030-03-20');
    expect(l.map((x) => x.status)).toEqual(['Liberado', 'Medido – aguardando crédito', 'Medição atrasada']);
    expect(l[0]!.tao).toBe(630_00);
    expect(liberacoes(c, HOJE)[2]!.status).toBe('Previsto');
  });

  it('valor real recebido substitui o calculado nas entradas', () => {
    const p = projetoExemplo();
    p.caixa.etapas[0]!.valorRecebidoReal = 41_999_00;
    // TAO da etapa 1 (630,00) é descontada no dia da liberação
    expect(calcularResumo(p, HOJE).saldoAtual).toBe(20_000_00 + 300_00 + 41_999_00 - 1_500_00 - 630_00);
  });

  it('avanço medido × previsto para hoje', () => {
    const c = projetoExemplo().caixa;
    expect(avancoMedido(c)).toBeCloseTo(0.42);
    expect(avancoPrevistoParaHoje(c, '2030-01-10')).toBe(0);
    expect(avancoPrevistoParaHoje(c, HOJE)).toBeCloseTo(0.4);
    expect(avancoPrevistoParaHoje(c, '2030-02-11')).toBeCloseTo(0.8);
  });
});

describe('juros de obra e contas automáticas', () => {
  it('estima juros sobre a parte do financiamento liberada', () => {
    const j = jurosEstimados(projetoExemplo().caixa);
    // financiamento = 90% do total; jan: 42.000 × 0,9 × 1% + 100 = 478,00
    expect(j.map((x) => [x.mesReferencia, x.valor, x.vencimento])).toEqual([
      ['2030-01', 478_00, '2030-02-10'],
      ['2030-02', 838_00, '2030-03-10'],
      ['2030-03', 1_000_00, '2030-04-10'],
    ]);
  });

  it('sem configuração de juros não gera estimativas', () => {
    const c = projetoExemplo().caixa;
    delete c.juros;
    expect(jurosEstimados(c)).toEqual([]);
  });

  it('valor real e pagamento substituem a estimativa', () => {
    const c = projetoExemplo().caixa;
    c.valoresReaisAutomaticos = { 'juros:2030-01': 480_00 };
    c.pagamentosAutomaticos = { 'tao:1': { data: '2030-02-10', banco: 'Banco A' } };
    const t = contasAutomaticas(c, HOJE);
    const j1 = t.find((x) => x.chave === 'juros:2030-01')!;
    expect([j1.valor, j1.estimado, j1.descricao]).toEqual([480_00, false, 'Juros de obra – ref. jan/30']);
    const tao1 = t.find((x) => x.chave === 'tao:1')!;
    expect([tao1.valor, tao1.estimado, tao1.pagamento?.banco, tao1.descontadaNaLiberacao]).toEqual([630_00, false, 'Banco A', undefined]);
    expect(t.find((x) => x.chave === 'tao:2')!.estimado).toBe(true);
  });
});

describe('painel (resumo)', () => {
  const r = calcularResumo(projetoExemplo(), HOJE);

  it('totais, saldo atual e projetado', () => {
    // pago: 1.000 (a) + 500 (c#1) + TAO 1 descontada na liberação (630) = 2.130
    expect(r.pago).toBe(1_500_00 + 630_00);
    const automaticas = 600_00 + 270_00 + 478_00 + 838_00 + 1_000_00;
    expect(r.aPagar).toBe(2_000_00 + 500_00 + 100_00 + automaticas);
    expect(r.saldoAtual).toBe(20_000_00 + 300_00 + 42_000_00 - 1_500_00 - 630_00);
    expect(r.saldoProjetado).toBe(r.saldoAtual + 700_00 + 40_000_00 + 18_000_00 - r.aPagar);
  });

  it('atrasadas e próximos vencimentos', () => {
    expect(r.alertas.atrasadas).toEqual({ quantidade: 1, valor: 100_00 }); // item avulso venceu em 02/01
    expect(r.alertas.proximos7Dias).toEqual({ quantidade: 1, valor: 2_000_00 });
  });

  it('separa recurso próprio do que ainda está "a definir"', () => {
    expect(r.recursoProprio.pago).toBe(1_000_00);
    expect(r.aDefinir).toEqual({ pago: 0, aPagar: 2_500_00 });
    expect(r.porOrigem.find((g) => g.nome === ORIGENS.aDefinir)?.total).toBe(2_500_00);
  });

  it('categorias fora da lista vão para "sem categoria"; orçamento por categoria', () => {
    const sem = r.porCategoria.find((g) => g.nome === '(Sem categoria / não listada)')!;
    expect(sem.total).toBe(100_00);
    const mat = r.porCategoria.find((g) => g.nome === 'Materiais')!;
    expect([mat.total, mat.saldoDoOrcado, mat.consumoDoOrcado]).toEqual([2_000_00, 58_000_00, 2_000_00 / 60_000_00]);
    expect(r.orcamentoTotal).toBe(105_000_00);
  });

  it('etapas comparadas com o cronograma', () => {
    const e1 = r.porEtapa.find((g) => g.nome === 'Etapa 1')!;
    expect([e1.valorDaEtapa, e1.percentualMedido]).toEqual([40_000_00, 0.42]);
    expect(r.porEtapa.find((g) => g.nome === 'Início da Obra')!.valorDaEtapa).toBe(20_000_00);
  });

  it('quadro mensal fecha com o saldo', () => {
    const ultimo = r.caixaMensal.at(-1)!;
    expect(ultimo.saldoProjetado).toBe(r.saldoProjetado);
    expect(r.caixaMensal.map((m) => m.situacao)).toContain('Mês atual');
    expect(r.porMes.at(-1)!.acumulado).toBe(r.comprometido);
  });

  it('comparação com a PLS', () => {
    // executado: 30.000 × 100% + 70.000 × 10% = 37.000
    expect(r.comparacaoPLS.executadoEstimado).toBe(37_000_00);
    expect(r.comparacaoPLS.pagoEmConstrucao).toBe(1_500_00);
    expect(r.comparacaoPLS.diferenca).toBe(1_500_00 - 37_000_00);
  });

  it('projeto vazio não quebra', () => {
    const p = projetoExemplo();
    p.lancamentos = [];
    p.entradas = [];
    p.caixa.etapas = [];
    p.orcamentoPorCategoria = {};
    const v = calcularResumo(p, HOJE);
    expect([v.pago, v.aPagar, v.percentualPagoDoOrcamento, v.caixaMensal.length]).toEqual([0, 0, 0, 0]);
  });
});
