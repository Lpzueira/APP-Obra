/** Alertas de acompanhamento da obra (dados inventados). */
import { describe, expect, it } from 'vitest';
import {
  ErroOperacao, ORIGENS, alertaContasSemana, alertaLiberacao, alertaMaoDeObra, alertaSaldoNegativo,
  andamentoNaData, calcularResumo, registrarAndamento, removerAndamento, tendenciaMaoDeObra, valorForaDoPadrao,
  type Lancamento, type Projeto,
} from '../src/dominio';
import { montarPainel } from '../src/app/painel';
import { telaInicio } from '../src/app/telas';
import { montarCaixa } from '../src/app/painel-caixa';
import { telaCaixa } from '../src/app/telas-caixa';
import { projetoExemplo } from './exemplo';

const compra = (id: string, categoria: string, valor: number, extra: Partial<Lancamento> = {}): Lancamento => ({
  id, fornecedor: 'Loja Fictícia', descricao: id, categoria, etapa: 'Etapa 1', forma: 'Pix', origem: ORIGENS.proprio,
  emissao: '2030-01-05', parcelas: [{ numero: 1, valor, vencimento: '2030-01-05', pagamento: { data: '2030-01-05' } }], ...extra,
});

describe('① falta dinheiro para as contas da semana', () => {
  it('avisa quando as contas dos próximos 7 dias (e as atrasadas) passam do saldo', () => {
    const p = projetoExemplo();
    p.lancamentos.push(compra('grande', 'Materiais', 80_000_00, { parcelas: [{ numero: 1, valor: 80_000_00, vencimento: '2030-02-06' }] }));
    const hoje = '2030-02-01';
    const saldo = calcularResumo(p, hoje).saldoAtual;
    const a = alertaContasSemana(p, hoje);
    // até 08/02: compra 80.000 (06/02) + mão de obra 2.000 (03/02) + a parcela atrasada de 02/01 (100)
    expect(a).toBeDefined();
    expect(a!.total).toBe(80_000_00 + 2_000_00 + 100_00);
    expect(a!.falta).toBe(a!.total - Math.max(0, saldo));
    expect(a!.ate).toBe('2030-02-08');
  });
  it('não avisa quando o saldo cobre as contas', () => {
    const p = projetoExemplo();
    p.entradas.push({ id: 'x', data: '2030-01-30', descricao: 'Aporte', origem: ORIGENS.proprio, valor: 50_000_00, recebida: true });
    expect(alertaContasSemana(p, '2030-02-01')).toBeUndefined();
  });
  it('a gaveta da etapa futura não entra na conta', () => {
    const p = projetoExemplo();
    p.entradas.push({ id: 'x', data: '2030-01-30', descricao: 'Aporte', origem: ORIGENS.proprio, valor: 50_000_00, recebida: true });
    p.etapasForaDoOrcamento = ['Etapa futura'];
    p.lancamentos.push(compra('g', 'Materiais', 900_000_00, { etapa: 'Etapa futura', parcelas: [{ numero: 1, valor: 900_000_00, vencimento: '2030-02-02' }] }));
    expect(alertaContasSemana(p, '2030-02-01')).toBeUndefined();
  });
});

describe('② saldo negativo previsto', () => {
  it('acha o primeiro mês negativo e quantas semanas faltam', () => {
    const r = { caixaMensal: [
      { mes: '2030-01', saldoProjetado: 5_000_00 }, { mes: '2030-02', saldoProjetado: 1_000_00 },
      { mes: '2030-03', saldoProjetado: -620_000 }, { mes: '2030-04', saldoProjetado: -1_000_00 },
    ] } as unknown as ReturnType<typeof calcularResumo>;
    expect(alertaSaldoNegativo('2030-01-10', r)).toEqual({ mes: '2030-03', saldo: -620_000, semanas: 7 });
  });
  it('ignora meses passados e além de 6 meses', () => {
    const r = { caixaMensal: [{ mes: '2029-12', saldoProjetado: -1 }, { mes: '2030-08', saldoProjetado: -1 }] } as unknown as ReturnType<typeof calcularResumo>;
    expect(alertaSaldoNegativo('2030-01-10', r)).toBeUndefined();
  });
});

describe('③ valor fora do padrão', () => {
  const comHistorico = (): Projeto => {
    const p = projetoExemplo();
    for (const [i, v] of [1_000_00, 1_200_00, 1_250_00, 1_300_00, 2_500_00].entries()) p.lancamentos.push(compra(`h${i}`, 'Materiais', v));
    return p;
  };
  it('avisa quando é ~4× o valor comum da categoria e passa de R$ 3.000', () => {
    const a = valorForaDoPadrao(comHistorico(), 'Materiais', 12_500_00);
    expect(a).toMatchObject({ categoria: 'Materiais', valor: 12_500_00, maior: 2_500_00 });
    expect(a!.comum).toBeGreaterThan(0);
    expect(a!.vezes).toBeGreaterThanOrEqual(4);
  });
  it('não avisa para valores normais, abaixo de R$ 3.000 ou com pouco histórico', () => {
    expect(valorForaDoPadrao(comHistorico(), 'Materiais', 2_000_00)).toBeUndefined();
    expect(valorForaDoPadrao(comHistorico(), 'Materiais', 2_900_00)).toBeUndefined();
    expect(valorForaDoPadrao(projetoExemplo(), 'Materiais', 50_000_00)).toBeUndefined();
  });
});

describe('④ andamento e liberação em risco', () => {
  // Etapa 1 medida 42% (crédito 20/01); próxima: Etapa 2, meta acumulada 82% em 11/02
  it('registra a estimativa, troca a do mesmo dia e não aceita menos que o medido', () => {
    let p = registrarAndamento(projetoExemplo(), '2030-01-25', 0.5);
    p = registrarAndamento(p, '2030-01-25', 0.55);
    expect(p.andamentoEstimado).toEqual([{ data: '2030-01-25', percentual: 0.55 }]);
    expect(() => registrarAndamento(p, '2030-01-26', 0.3)).toThrow(ErroOperacao);
    expect(() => registrarAndamento(p, '2030-01-26', 0)).toThrow(ErroOperacao);
    expect(removerAndamento(p, '2030-01-25').andamentoEstimado).toEqual([]);
    expect(andamentoNaData(p, '2030-01-26')).toEqual({ percentual: 0.55, data: '2030-01-25', fonte: 'estimativa' });
  });
  it('pede a estimativa quando a medição está perto e não há estimativa recente', () => {
    const a = alertaLiberacao(projetoExemplo(), '2030-01-25');
    expect(a).toMatchObject({ etapa: 'Etapa 2', situacao: 'sem-estimativa', fonte: 'medicao' });
    expect(a!.meta).toBeCloseTo(0.82, 6);
  });
  it('em risco quando, no ritmo atual, a obra não chega à meta', () => {
    // 42% em 20/01 → 50% em 30/01: 0,8 ponto/dia; em 11/02 (12 dias) chega a ~59,6% < 82%
    const p = registrarAndamento(projetoExemplo(), '2030-01-30', 0.5);
    const a = alertaLiberacao(p, '2030-01-31');
    expect(a!.situacao).toBe('risco');
    expect(a!.previsto).toBeCloseTo(0.5 + 0.008 * 12, 6);
  });
  it('ok quando o ritmo leva à meta', () => {
    const p = registrarAndamento(projetoExemplo(), '2030-01-30', 0.75);
    expect(alertaLiberacao(p, '2030-01-31')!.situacao).toBe('ok');
  });
  it('a aba CAIXA mostra o card do andamento com o campo', () => {
    const p = registrarAndamento(projetoExemplo(), '2030-01-30', 0.5);
    const html = telaCaixa(montarCaixa(p, '2030-01-31')).html;
    expect(html).toContain('Andamento da obra · Etapa 2');
    expect(html).toContain('id="form-andamento"');
    expect(html).toContain('No ritmo das últimas semanas');
  });
});

describe('⑤ mão de obra à frente da obra', () => {
  it('avisa quando o pago de mão de obra passa o andamento em 10 pontos ou mais, com a tendência', () => {
    const p = projetoExemplo();
    // orçado 40.000; pago 28.000 = 70% contra 42% medido
    p.lancamentos.push(compra('m1', 'Mão de Obra', 8_000_00, { parcelas: [{ numero: 1, valor: 8_000_00, vencimento: '2030-01-03', pagamento: { data: '2030-01-03' } }] }));
    p.lancamentos.push(compra('m2', 'Mão de Obra', 20_000_00, { parcelas: [{ numero: 1, valor: 20_000_00, vencimento: '2030-02-20', pagamento: { data: '2030-02-20' } }] }));
    const a = alertaMaoDeObra(p, '2030-02-25');
    expect(a).toBeDefined();
    expect(a!.consumo).toBeCloseTo(0.7, 6);
    expect(a!.obra).toBeCloseTo(0.42, 6);
    expect(tendenciaMaoDeObra(a!)).toMatch(/aumentando/);
  });
  it('não avisa quando a mão de obra acompanha a obra', () => {
    expect(alertaMaoDeObra(projetoExemplo(), '2030-02-25')).toBeUndefined();
  });
});

describe('tela inicial', () => {
  it('mostra os novos alertas do mais grave ao menos grave, tocáveis', () => {
    const p = projetoExemplo();
    p.lancamentos.push(compra('grande', 'Materiais', 80_000_00, { parcelas: [{ numero: 1, valor: 80_000_00, vencimento: '2030-02-06' }] }));
    const painel = montarPainel(p, '2030-02-01');
    const tons = painel.avisos.map((a) => a.tom);
    const peso = { problema: 0, atencao: 1, info: 2, ok: 3 } as const;
    expect([...tons].sort((a, b) => peso[a] - peso[b])).toEqual(tons);
    const semana = painel.avisos.find((a) => a.titulo === 'Falta dinheiro para as contas da semana');
    expect(semana?.acao).toBe('contas');
    const html = telaInicio(painel).html;
    expect(html).toContain('data-acao="contas"');
    expect(html).not.toMatch(/style=/);
  });
});
