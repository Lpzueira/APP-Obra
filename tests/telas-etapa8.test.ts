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

  it('gaveta da etapa futura: fica fora de todos os valores da obra e pode ser incorporada depois', async () => {
    const { adicionarLancamento, calcularResumo, incorporarGaveta, pagarTitulo, titulosDoProjeto } = await import('../src/dominio');
    const base = projetoExemplo();
    const cat = base.categoriasConstrucao[0]!;
    const fora = 'Etapa futura (fora da Caixa)';
    base.etapasGasto.push(fora);
    base.etapasForaDoOrcamento = [fora];
    const novo = { id: 'L-futura', fornecedor: 'Pedreiro', descricao: 'Fundação futura', categoria: cat, etapa: fora, forma: base.formasPagamento[0]!, origem: ORIGENS.proprio, valorTotal: 1_000_00, quantidadeParcelas: 1, primeiroVencimento: HOJE };
    let p = adicionarLancamento(base, novo as never).projeto;
    const chave = titulosDoProjeto(p, HOJE).find((t) => t.etapa === fora)!.chave;
    p = pagarTitulo(p, chave, { data: HOJE, banco: base.bancos[0]!, origem: ORIGENS.proprio });
    const r0 = calcularResumo(base, HOJE);
    const r1 = calcularResumo(p, HOJE);
    // nada da obra muda: saldo, totais, orçamento, recurso próprio, PLS, Saúde
    for (const k of ['pago', 'aPagar', 'comprometido', 'saldoAtual', 'saldoProjetado', 'percentualPagoDoOrcamento', 'percentualComprometidoDoOrcamento'] as const) {
      expect(r1[k], k).toBe(r0[k]);
    }
    expect(r1.recursoProprio).toEqual(r0.recursoProprio);
    expect(r1.porCategoria).toEqual(r0.porCategoria.map((g) => ({ ...g })));
    expect(r1.comparacaoPLS).toEqual(r0.comparacaoPLS);
    expect(calcularSaude(p, HOJE).comprometidoConstrucao).toBe(calcularSaude(base, HOJE).comprometidoConstrucao);
    expect(r1.foraDaObra).toEqual({ pago: 1_000_00, aPagar: 0, etapas: [fora] });
    // no modo "como a planilha 2.12" (só para conferir a importação) ela volta aos totais
    expect(calcularResumo(p, HOJE, { incluirForaDaObra: true }).pago - r0.pago).toBe(1_000_00);
    // fora da lista de contas e da tela inicial; aparece na tela da gaveta e no botão de Mais
    const { listarContas } = await import('../src/app/telas-contas');
    expect(listarContas(p, HOJE, 'todas').some((t) => t.etapa === fora)).toBe(false);
    const { telaGaveta } = await import('../src/app/telas-etapa8');
    const g = telaGaveta(p, HOJE).html;
    expect(g).toContain('Pedreiro');
    expect(g).toContain('Incorporar à obra');
    // incorporar: os gastos vão para a etapa escolhida e o pago entra como aporte; o saldo não muda
    const destino = base.etapasGasto[0]!;
    const inc = incorporarGaveta(p, fora, destino, HOJE);
    expect([inc.aporte, inc.lancamentos]).toEqual([1_000_00, 1]);
    const r2 = calcularResumo(inc.projeto, HOJE);
    expect(r2.saldoAtual).toBe(r1.saldoAtual);
    expect(r2.pago - r1.pago).toBe(1_000_00);
    expect(r2.foraDaObra.pago).toBe(0);
    expect(() => incorporarGaveta(p, fora, fora, HOJE)).toThrow();
  });
});
