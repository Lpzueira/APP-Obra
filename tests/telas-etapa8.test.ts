/** Telas da Etapa 8 (dados inventados). */
import { describe, expect, it } from 'vitest';
import { adicionarEntrada, calcularSaude, ORIGENS } from '../src/dominio';
import { telaEditarEntrada, telaEditarGasto, telaEntradas, telaSaude } from '../src/app/telas-etapa8';
import { projetoExemplo } from './exemplo';

const HOJE = '2026-03-10';

describe('telas da Etapa 8', () => {
  it('Saúde da obra mostra teto, categorias e os 5 indicadores', () => {
    const p = projetoExemplo();
    const html = telaSaude(calcularSaude(p, HOJE)).html;
    for (const t of ['Saúde da obra', 'Gasto × andamento', 'Quanto custou cada R$ 1,00', 'Custo final projetado', 'Prazo', 'Fôlego do caixa', 'Ritmo de gasto'])
      expect(html).toContain(t);
    expect(html).toMatch(/Teto R\$/);
  });

  it('entradas: lista, formulário de ajuste e nenhuma opção "A definir"', () => {
    const p = adicionarEntrada(projetoExemplo(), { data: '2026-03-01', descricao: 'Aporte <b>teste</b>', origem: ORIGENS.proprio, valor: 100_00, recebida: true });
    const html = telaEntradas(p, HOJE).html;
    expect(html).toContain('Acertar saldo');
    expect(html).toContain('Aporte &lt;b&gt;teste&lt;/b&gt;');
    expect(html).not.toContain('value="A definir"');
  });

  it('editar entrada vem preenchida', () => {
    const p = adicionarEntrada(projetoExemplo(), { data: '2026-03-01', descricao: 'Aporte', origem: ORIGENS.proprio, valor: 1234_56, recebida: false }, 'E-1');
    const html = telaEditarEntrada(p.entradas.find((e) => e.id === 'E-1')!, HOJE).html;
    expect(html).toContain('value="1234,56"');
    expect(html).toMatch(/value="nao" checked/);
  });

  it('editar gasto vem preenchido e avisa quando há parcelas', () => {
    const p = projetoExemplo();
    const l = p.lancamentos.find((x) => x.parcelas.length > 1) ?? p.lancamentos[0]!;
    const html = telaEditarGasto(p, l, 1).html;
    expect(html).toContain(`data-id="${l.id}"`);
    expect(html).toContain(`value="${l.fornecedor.replace(/&/g, '&amp;')}"`);
    if (l.parcelas.length > 1) expect(html).toContain('valem para todas as parcelas');
  });
});

describe('valor líquido da CAIXA', () => {
  it('a aba CAIXA mostra liberação − TAO = líquido em cada etapa', async () => {
    const { montarCaixa } = await import('../src/app/painel-caixa');
    const { telaCaixa } = await import('../src/app/telas-caixa');
    const c = montarCaixa(projetoExemplo(), HOJE);
    for (const e of c.etapas) expect(e.liquido).toBe((e.recebido ?? e.valor) - e.tao);
    expect(c.liquidoTotal).toBe(c.etapas.reduce((s, e) => s + (e.recebido ?? e.valor) - e.tao, 0));
    const html = telaCaixa(c).html;
    expect(html).toContain('Líquido total');
    expect(html).toMatch(/= líquido/);
  });
});

describe('regras da planilha 2.12', () => {
  it('TAO só sobre a parte do financiamento', async () => {
    const { taoDaLiberacao } = await import('../src/dominio');
    const c = projetoExemplo().caixa;
    const total = c.financiamentoObra + c.fgts;
    expect(taoDaLiberacao(c, 10_000_00)).toBe(150_00);
    c.taoSobreFinanciamento = true;
    expect(taoDaLiberacao(c, 10_000_00)).toBe(Math.round((10_000_00 * 0.015 * c.financiamentoObra) / total));
  });

  it('gasto de etapa fora do orçamento conta no caixa, mas não no orçado nem na PLS', async () => {
    const { adicionarLancamento, calcularResumo } = await import('../src/dominio');
    const base = projetoExemplo();
    const cat = base.categoriasConstrucao[0]!;
    base.etapasGasto.push('Etapa futura (fora da Caixa)');
    base.etapasForaDoOrcamento = ['Etapa futura (fora da Caixa)'];
    const novo = { id: 'L-futura', fornecedor: 'Pedreiro', descricao: 'Fundação futura', categoria: cat, etapa: 'Etapa futura (fora da Caixa)', forma: base.formasPagamento[0]!, origem: ORIGENS.proprio, valorTotal: 1_000_00, quantidadeParcelas: 1, primeiroVencimento: HOJE };
    const { projeto: p } = adicionarLancamento(base, novo as never);
    const r0 = calcularResumo(base, HOJE);
    const r1 = calcularResumo(p, HOJE);
    expect(r1.comprometido - r0.comprometido).toBe(1_000_00);
    const g0 = r0.porCategoria.find((g) => g.nome === cat)!;
    const g1 = r1.porCategoria.find((g) => g.nome === cat)!;
    expect(g1.total - g0.total).toBe(1_000_00);
    expect(g1.saldoDoOrcado).toBe(g0.saldoDoOrcado);
    expect(r1.comparacaoPLS.comprometidoEmConstrucao).toBe(r0.comparacaoPLS.comprometidoEmConstrucao);
    expect(calcularSaude(p, HOJE).comprometidoConstrucao).toBe(calcularSaude(base, HOJE).comprometidoConstrucao);
    // não entra no recurso próprio do contrato nem no "% do orçamento" da tela inicial
    expect(r1.recursoProprio).toEqual(r0.recursoProprio);
    expect(r1.percentualComprometidoDoOrcamento).toBe(r0.percentualComprometidoDoOrcamento);
    expect(r1.percentualPagoDoOrcamento).toBe(r0.percentualPagoDoOrcamento);
    // mas aparece separado, e o caixa enxerga a saída
    expect(r1.foraDaObra).toEqual({ pago: 0, aPagar: 1_000_00, etapas: ['Etapa futura (fora da Caixa)'] });
    expect(r0.saldoProjetado - r1.saldoProjetado).toBe(1_000_00);
    const { telaInicio } = await import('../src/app/telas');
    const { montarPainel } = await import('../src/app/painel');
    const html = telaInicio(montarPainel(p, HOJE)).html;
    expect(html).toContain('Adiantado para depois');
    expect(html).toContain('Etapa futura (fora da Caixa)');
    expect(telaInicio(montarPainel(base, HOJE)).html).not.toContain('Adiantado para depois');
  });
});
