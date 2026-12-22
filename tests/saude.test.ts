/** Saúde da obra (dados inventados). */
import { ORIGENS, calcularSaude, dataPrevistaParaAvanco, pagarTitulo, type Projeto } from '../src/dominio';
import { projetoExemplo } from './exemplo';

const HOJE = '2030-02-05';
// Exemplo: teto R$ 100.000; etapa 1 medida 42% (levantamento 2030-01-15); construção = Materiais + Mão de Obra.
function exemplo(): Projeto {
  const p = projetoExemplo();
  p.caixa.etapas[0]!.dataLevantamento = '2030-01-15';
  return p;
}

describe('saúde da obra', () => {
  it('obra executada = avanço medido × teto (valor da obra no contrato)', () => {
    const s = calcularSaude(exemplo(), HOJE);
    expect(s.teto).toBe(100_000_00);
    expect(s.avanco).toBeCloseTo(0.42);
    expect(s.executado).toBe(42_000_00);
  });

  it('só conta gastos de construção', () => {
    const s = calcularSaude(exemplo(), HOJE);
    // pagos de construção: Cimento 1.000 + Areia parc.1 500 (Financiamento/Categoria Antiga ficam de fora)
    expect(s.pagoConstrucao).toBe(1_500_00);
  });

  it('R$ por R$ 1,00 de obra: ok abaixo de 1,05; problema acima de 1,20', () => {
    const p = exemplo();
    expect(calcularSaude(p, HOJE).custoPorReal.tom).toBe('ok');
    p.lancamentos.push({ id: 'z', fornecedor: 'Empreiteiro', descricao: 'Serviço', categoria: 'Mão de Obra', etapa: 'Etapa 1', forma: 'Pix', origem: ORIGENS.proprio,
      parcelas: [{ numero: 1, valor: 50_000_00, vencimento: '2030-01-20', pagamento: { data: '2030-01-20' } }] });
    const s = calcularSaude(p, HOJE);
    expect(s.custoPorReal.valor).toBeCloseTo(51_500 / 42_000, 5);
    expect(s.custoPorReal.tom).toBe('problema');
  });

  it('categoria: mão de obra paga bem acima do avanço gera alerta; material tem mais folga', () => {
    const p = exemplo();
    p.lancamentos.push({ id: 'm', fornecedor: 'Pedreiro', descricao: 'Semana', categoria: 'Mão de Obra', etapa: 'Etapa 1', forma: 'Pix', origem: ORIGENS.proprio,
      parcelas: [{ numero: 1, valor: 26_000_00, vencimento: '2030-01-20', pagamento: { data: '2030-01-20' } }] }); // 65% de 40 mil
    p.lancamentos.push({ id: 'n', fornecedor: 'Loja', descricao: 'Tijolo', categoria: 'Materiais', etapa: 'Etapa 1', forma: 'Pix', origem: ORIGENS.proprio,
      parcelas: [{ numero: 1, valor: 35_000_00, vencimento: '2030-01-20', pagamento: { data: '2030-01-20' } }] }); // (35+1+0,5)/60 = 61%
    const s = calcularSaude(p, HOJE);
    const mo = s.categorias.find((c) => c.nome === 'Mão de Obra')!;
    const mat = s.categorias.find((c) => c.nome === 'Materiais')!;
    expect(mo.tom).toBe('problema'); // 65% contra 42% (+23 pontos)
    expect(mat.tom).toBe('ok'); // 61% contra 42% (+19 pontos): material tem folga de 20 pontos (comprar antes é normal)
    p.lancamentos.push({ id: 'o', fornecedor: 'Loja', descricao: 'Ferro', categoria: 'Materiais', etapa: 'Etapa 1', forma: 'Pix', origem: ORIGENS.proprio,
      parcelas: [{ numero: 1, valor: 3_000_00, vencimento: '2030-01-20', pagamento: { data: '2030-01-20' } }] }); // 66% (+24 pontos)
    const mat2 = calcularSaude(p, HOJE).categorias.find((c) => c.nome === 'Materiais')!;
    expect(mat2.tom).toBe('atencao');
    expect(mat2.texto).toMatch(/Comprar antes/);
  });

  it('projeção do custo final: avisa que é pouco confiável antes de 30% e nunca passa de "atenção" nesse caso', () => {
    const p = exemplo();
    p.caixa.etapas[0]!.percentualMedido = 0.1;
    p.lancamentos.push({ id: 'z', fornecedor: 'X', descricao: 'Y', categoria: 'Materiais', etapa: 'Etapa 1', forma: 'Pix', origem: ORIGENS.proprio,
      parcelas: [{ numero: 1, valor: 30_000_00, vencimento: '2030-01-20', pagamento: { data: '2030-01-20' } }] });
    const s = calcularSaude(p, HOJE);
    expect(s.projecao.valor).toBe(Math.round(31_500_00 / 0.1));
    expect(s.projecao.confiavel).toBe(false);
    expect(s.projecao.tom).toBe('atencao');
    expect(s.projecao.texto).toMatch(/pouco confiável/);
  });

  it('prazo: data prevista por interpolação do cronograma', () => {
    const et = exemplo().caixa.etapas; // 40% em 2030-01-11, 80% em 2030-02-11, 100% em 2030-03-11
    expect(dataPrevistaParaAvanco(et, 0.4)).toBe('2030-01-11');
    expect(dataPrevistaParaAvanco(et, 0.6)).toBe('2030-01-27'); // metade do caminho entre 11/01 e 11/02 (31 dias → 16)
    expect(dataPrevistaParaAvanco(et, 0)).toBe('2029-12-12');
  });

  it('prazo: medição chegou depois do previsto → atraso em dias e custo do atraso em juros', () => {
    const p = exemplo();
    p.caixa.etapas[0]!.dataLevantamento = '2030-02-20'; // 42% previsto para ~2030-01-12
    const s = calcularSaude(p, HOJE);
    expect(s.prazo.dias).toBeGreaterThan(30);
    expect(s.prazo.tom).toBe('problema');
    expect(s.prazo.texto).toMatch(/dias atrasada/);
    expect(s.prazo.custoMesDeAtraso).toBeGreaterThan(0);
  });

  it('sem medição: indicadores explicam que aparecem depois da 1ª PLS', () => {
    const p = exemplo();
    delete p.caixa.etapas[0]!.percentualMedido;
    delete p.caixa.etapas[0]!.dataLiberacao;
    const s = calcularSaude(p, HOJE);
    expect(s.custoPorReal.tom).toBe('info');
    expect(s.projecao.tom).toBe('info');
    expect(s.prazo.tom).toBe('info');
  });

  it('caixa: saldo previsto negativo vira problema', () => {
    const p = exemplo();
    p.caixa.recursoProprioObra = 0;
    p.lancamentos.push({ id: 'g', fornecedor: 'Grande', descricao: 'Compra', categoria: 'Materiais', etapa: 'Etapa 2', forma: 'Pix', origem: ORIGENS.proprio,
      parcelas: [{ numero: 1, valor: 200_000_00, vencimento: '2030-02-20' }] });
    const s = calcularSaude(p, HOJE);
    expect(s.caixa.tom).toBe('problema');
    expect(s.caixa.texto).toMatch(/negativo/);
  });

  it('ritmo: média dos últimos 3 meses de pagamentos de construção', () => {
    const p = pagarTitulo(exemplo(), 'c#2', { data: '2030-02-01', origem: ORIGENS.proprio });
    const s = calcularSaude(p, HOJE);
    expect(s.ritmo.mediaMensal).toBe(Math.round((1_000_00 + 500_00 + 500_00) / 3));
  });
});
