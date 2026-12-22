/** Exportar para Excel e importar de volta (dados inventados). */
import { calcularResumo, jurosEstimados, titulosDoProjeto, type Projeto } from '../src/dominio';
import { exportarPlanilha, dataParaSerial, montarAbas } from '../src/exportacao/planilha';
import { crc32 } from '../src/exportacao/xlsx-escrita';
import { importarPlanilha211 } from '../src/importacao/planilha211';
import { lerXlsx } from '../src/importacao/xlsx';
import { projetoExemplo } from './exemplo';

const HOJE = '2030-02-05';

function comCasosReais(): Projeto {
  const p = projetoExemplo();
  p.caixa.etapas[0]!.valorRecebidoReal = 41_000_00;
  p.caixa.valoresReaisAutomaticos = { 'tao:1': 610_00, 'juros:2030-01': 123_45 };
  p.caixa.pagamentosAutomaticos = { 'tao:1': { data: '2030-02-01', banco: 'Banco B' } };
  p.lancamentos.push({
    id: 'parc', fornecedor: 'Loja Parcelada', descricao: 'Porta', categoria: 'Materiais', etapa: 'Etapa 2',
    forma: 'Cartão', origem: 'Recursos Próprios', emissao: '2030-01-08',
    parcelas: [1, 2, 3].map((n) => ({ numero: n, valor: n === 3 ? 333_34 : 333_33, vencimento: `2030-0${n}-15` })),
  });
  p.lancamentos[0]!.observacoes = 'Entrega no portão';
  return p;
}

async function idaEVolta(p: Projeto) {
  const bytes = exportarPlanilha(p, HOJE);
  return importarPlanilha211(await lerXlsx(bytes));
}

const resumoComparavel = (p: Projeto) => {
  const r = calcularResumo(p, HOJE);
  return {
    pago: r.pago, aPagar: r.aPagar, saldoAtual: r.saldoAtual, saldoProjetado: r.saldoProjetado,
    liberadoBruto: r.liberadoBruto, saldoALiberar: r.saldoALiberar, avanco: r.avancoMedido,
    porOrigem: r.porOrigem.map((g) => [g.nome, g.pago, g.aPagar]),
    porCategoria: r.porCategoria.map((g) => [g.nome, g.pago, g.aPagar]),
    alertas: r.alertas,
  };
};

describe('exportar para Excel', () => {
  it('a data vira o número de série do Excel', () => {
    expect(dataParaSerial('1900-03-01')).toBe(61);
    expect(dataParaSerial('2030-02-05')).toBe(47519);
  });

  it('CRC32 confere com o valor conhecido', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('gera um arquivo que o próprio leitor abre, com as abas do formato 2.x', async () => {
    const lida = await lerXlsx(exportarPlanilha(comCasosReais(), HOJE));
    for (const aba of ['Resumo', 'Contas a Pagar', 'Controle de Caixa', 'Cronograma Físico-Financeiro', 'Juros de Obra', 'Orçamento', 'Listas']) {
      expect(lida.abas).toContain(aba);
    }
    expect(lida.celula('Contas a Pagar', 'I8').formula).toMatch(/Pago/);
    expect(lida.celula('Resumo', 'H8').formula).toBeTruthy();
  });

  it('ida e volta: os totais, as parcelas e os valores reais continuam iguais', async () => {
    const p = comCasosReais();
    const { projeto: volta, relatorio } = await idaEVolta(p);
    expect(resumoComparavel(volta)).toEqual(resumoComparavel(p));
    expect(relatorio.tudoCerto).toBe(true);
    expect(relatorio.conferencias).toHaveLength(6);
    expect(volta.lancamentos).toHaveLength(p.lancamentos.length);
    const porta = volta.lancamentos.find((l) => l.fornecedor === 'Loja Parcelada')!;
    expect(porta.descricao).toBe('Porta');
    expect(porta.parcelas.map((x) => x.valor)).toEqual([333_33, 333_33, 333_34]);
    expect(volta.caixa.etapas[0]!.valorRecebidoReal).toBe(41_000_00);
    expect(volta.caixa.valoresReaisAutomaticos).toEqual({ 'tao:1': 610_00, 'juros:2030-01': 123_45 });
    expect(volta.caixa.pagamentosAutomaticos).toEqual({ 'tao:1': { data: '2030-02-01', banco: 'Banco B' } });
    expect(volta.caixa.etapas[0]!.percentualMedido).toBeCloseTo(0.42, 10);
    expect(volta.caixa.juros).toEqual(p.caixa.juros);
    expect(jurosEstimados(volta.caixa)).toEqual(jurosEstimados(p.caixa));
    expect(volta.bancos).toEqual(expect.arrayContaining(['Banco A']));
    expect(volta.lancamentos.find((l) => l.descricao === 'Cimento')!.parcelas[0]!.pagamento).toEqual({ data: '2030-01-05', banco: 'Banco A' });
    expect(volta.lancamentos.find((l) => l.descricao === 'Cimento')!.observacoes).toBe('Entrega no portão');
    expect(volta.orcamentoPorCategoria).toEqual(p.orcamentoPorCategoria);
    expect(volta.servicosPLS).toEqual(p.servicosPLS);
    expect(volta.valorObraPLS).toBe(p.valorObraPLS);
    expect(volta.entradas.map((e) => [e.data, e.valor, e.recebida])).toEqual(p.entradas.map((e) => [e.data, e.valor, e.recebida]));
    expect(titulosDoProjeto(volta, HOJE)).toHaveLength(titulosDoProjeto(p, HOJE).length);
  });

  it('exportar duas vezes seguidas (ida, volta, ida) dá o mesmo arquivo', async () => {
    const { projeto: volta } = await idaEVolta(comCasosReais());
    const { projeto: volta2 } = await idaEVolta(volta);
    expect(resumoComparavel(volta2)).toEqual(resumoComparavel(volta));
  });

  it('não exporta saldo devedor, dívida total nem campo de lote', () => {
    const abas = montarAbas(comCasosReais(), HOJE);
    const juros = abas.find((a) => a.nome === 'Juros de Obra')!;
    expect(juros.celulas.get('B3')).toBeUndefined();
    expect(juros.celulas.get('B7')).toBeUndefined();
    expect(juros.celulas.get('B4')?.v).toBe(0);
    expect(abas.find((a) => a.nome === 'Controle de Caixa')!.celulas.get('E4')).toBeUndefined();
    expect(abas.find((a) => a.nome === 'Resumo')!.celulas.get('F4')).toBeUndefined();
    const textos = abas.flatMap((a) => [...a.celulas.values()].map((c) => `${c.v ?? ''} ${c.f ?? ''}`)).join('\n');
    expect(textos).not.toMatch(/valor do lote\s*\(|saldo devedor estimado|d[ií]vida total \(/i);
  });

  it('textos com caracteres especiais não quebram o arquivo', async () => {
    const p = comCasosReais();
    p.lancamentos[0]!.descricao = 'Tubo <½"> & "conexões" \u0001';
    const { projeto: volta } = await idaEVolta(p);
    expect(volta.lancamentos.some((l) => l.descricao.startsWith('Tubo <½"> & "conexões"'))).toBe(true);
  });

  it('projeto sem lançamentos também exporta', async () => {
    const p = projetoExemplo();
    p.lancamentos = [];
    p.entradas = [];
    const { projeto: volta } = await idaEVolta(p);
    expect(volta.lancamentos).toHaveLength(0);
    expect(calcularResumo(volta, HOJE).saldoAtual).toBe(calcularResumo(p, HOJE).saldoAtual);
  });
});
