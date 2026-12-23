/** Tela inicial: números e avisos (dados inventados). */
import { montarPainel, dataCurta } from '../src/app/painel';
import { esc, h, bruto } from '../src/app/html';
import { telaInicio } from '../src/app/telas';
import { projetoExemplo } from './exemplo';

describe('Painel da tela inicial', () => {
  const hoje = '2030-02-05';
  const p = montarPainel(projetoExemplo(), hoje);

  it('barras: obra medida, liberado e orçamento pago', () => {
    expect(p.barras.obraExecutada).toBeCloseTo(0.42, 10);
    expect(p.barras.liberadoCaixa).toBeCloseTo(0.42, 10);
    expect(p.barras.orcamentoPago).toBeCloseTo(p.resumo.percentualPagoDoOrcamento, 10);
    expect(p.barras.orcamentoComprometido).toBeGreaterThanOrEqual(p.barras.orcamentoPago);
  });

  it('próximos 7 dias: inclui atrasadas e a vencer, em ordem de vencimento, sem as pagas', () => {
    const datas = p.proximas.map((c) => c.vencimento);
    expect(datas).toEqual([...datas].sort());
    expect(datas.every((d) => d <= '2030-02-12')).toBe(true);
    expect(p.proximas.find((c) => c.vencimento === '2030-01-02')?.atrasada).toBe(true); // item avulso vencido
    expect(p.proximas.some((c) => c.titulo === 'Pedreiro Exemplo')).toBe(true); // vence 03/02
    expect(p.proximasTotal).toBe(p.proximas.reduce((s, c) => s + c.valor, 0));
  });

  it('avisos: atrasadas e próxima medição', () => {
    expect(p.avisos[0]).toMatchObject({ tom: 'problema' });
    // perto da medição e sem estimativa de andamento, o aviso pede a estimativa (no lugar de "Próxima medição")
    expect(p.avisos.some((a) => /Próxima medição|Informe o andamento/.test(a.titulo) && /Etapa 2/.test(a.texto))).toBe(true);
  });

  it('aviso de orçamento com concordância certa', () => {
    const proj = projetoExemplo();
    proj.orcamentoPorCategoria = { Materiais: 100, 'Mão de Obra': 100 };
    expect(montarPainel(proj, hoje).avisos.some((a) => a.titulo === '2 categorias passaram de 90% do orçado')).toBe(true);
    proj.orcamentoPorCategoria = { Materiais: 100 };
    expect(montarPainel(proj, hoje).avisos.some((a) => a.titulo === '1 categoria passou de 90% do orçado')).toBe(true);
  });

  it('sem medições pendentes e sem contas lançadas, não inventa avisos', () => {
    const proj = projetoExemplo();
    proj.lancamentos = [];
    proj.caixa.etapas = proj.caixa.etapas.map((e) => ({ ...e, percentualMedido: e.percentualPrevisto, dataLiberacao: '2030-01-20' }));
    proj.caixa.juros = undefined;
    const vazio = montarPainel(proj, hoje);
    // só as TAOs das liberações (contas automáticas reais) aparecem
    expect(vazio.proximas.every((c) => c.chave.startsWith('tao:'))).toBe(true);
    expect(vazio.avisos).toEqual([]);
  });

  it('dataCurta', () => {
    expect(dataCurta('2030-01-09')).toBe('9/jan');
  });
});

describe('Segurança da tela', () => {
  it('textos vindos dos dados são escapados (não viram código)', () => {
    expect(esc('<img src=x onerror=alert(1)>')).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(h`<b>${'<script>'}</b>`.html).toBe('<b>&lt;script&gt;</b>');
    expect(h`${bruto('<i>ok</i>')}`.html).toBe('<i>ok</i>');
    const proj = projetoExemplo();
    proj.lancamentos[1]!.fornecedor = '<script>alert(1)</script>';
    const html = telaInicio(montarPainel(proj, '2030-02-05')).html;
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('nenhum estilo escrito direto no HTML (exigência da política de segurança)', () => {
    expect(telaInicio(montarPainel(projetoExemplo(), '2030-02-05')).html).not.toMatch(/style=/);
  });
});
