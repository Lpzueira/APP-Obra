/** Aba Contas: escolher a categoria e ver a soma (dados inventados). */
import { describe, expect, it } from 'vitest';
import { blocoContas, categoriasComContas, listarContas, somarContas, telaContas } from '../src/app/telas-contas';
import { projetoExemplo } from './exemplo';

const HOJE = '2030-01-20';
const p = projetoExemplo();

describe('soma por categoria', () => {
  it('soma pago e a pagar da categoria, contando parcelas', () => {
    expect(somarContas(p, HOJE, '', 'Materiais')).toEqual({ pago: 1_500_00, qtdPagas: 2, aPagar: 500_00, qtdAPagar: 1, total: 2_000_00 });
    expect(somarContas(p, HOJE, '', 'Mão de Obra')).toMatchObject({ pago: 0, aPagar: 2_000_00 });
  });
  it('as categorias somadas fecham com o total de todas as contas', () => {
    const cats = categoriasComContas(p, HOJE);
    const total = cats.reduce((s, c) => s + somarContas(p, HOJE, '', c).total, 0);
    expect(total).toBe(listarContas(p, HOJE, 'todas').reduce((s, t) => s + t.valor, 0));
  });
  it('categoria e busca funcionam juntas', () => {
    expect(somarContas(p, HOJE, 'areia', 'Materiais').total).toBe(1_000_00);
    expect(listarContas(p, HOJE, 'todas', 'areia', 'Mão de Obra')).toEqual([]);
  });
});

describe('tela', () => {
  it('sem categoria nem busca, o cartão da soma não aparece', () => {
    expect(blocoContas(p, HOJE, 'todas', '').html).not.toContain('Já pago');
  });
  it('mostra o valor pago mesmo no filtro A pagar e marca a categoria escolhida', () => {
    const html = telaContas(p, HOJE, 'apagar', '', 'Materiais').html;
    expect(html).toContain('Já pago');
    expect(html.replace(/\s/g, ' ')).toContain('R$ 1.500,00');
    expect(html).toMatch(/value="Materiais" selected/);
  });
});
