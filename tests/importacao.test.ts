/** Importação da planilha 2.x — só com dados INVENTADOS. */
import { lerXlsx, serialParaData, ErroPlanilha } from '../src/importacao/xlsx';
import { importarPlanilha211, citaValorDoLote } from '../src/importacao/planilha211';
import { agruparParcelas, analisarDescricao, type LinhaConta } from '../src/importacao/agrupar';
import { montarXlsx, serial, type Pasta } from './xlsx-ficticio';

const LOTE_FICTICIO = 'R$ 77.777,00';

function pastaFicticia(): Pasta {
  const conta = (i: number, c: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(c).map(([col, v]) => [`${col}${i}`, v])) as Pasta[string];
  return {
    Resumo: { E4: 100000, E5: 10000, F4: LOTE_FICTICIO, C8: 1, C9: 0, H7: 0, H8: 0, H9: 0 },
    'Contas a Pagar': {
      ...conta(8, { A: 'Loja A', B: 'Cimento – parc. 1/3', C: 'Materiais', D: 'Etapa 1', E: 100, F: serial('2027-01-10'), G: serial('2027-02-10'), H: serial('2027-02-10'), J: 'Pix', K: 'Recursos Próprios', M: 'nota 123' }),
      ...conta(9, { A: 'Loja A', B: 'Cimento – parc. 2/3', C: 'Materiais', D: 'Etapa 1', E: 100, F: serial('2027-01-10'), G: serial('2027-03-10'), J: 'Pix', K: 'Parcela CAIXA', M: 'nota 123' }),
      ...conta(10, { A: 'Loja A', B: 'Cimento – parc. 3/3', C: 'Materiais', D: 'Etapa 1', E: 100.01, F: serial('2027-01-10'), G: serial('2027-04-10'), J: 'Pix', K: 'Recursos Próprios' }),
      ...conta(11, { A: 'Pedreiro', B: 'Semana 1', C: 'Mão de Obra', D: 'Etapa 1', E: 500, H: serial('2027-01-20'), J: 'Pix', K: 'Recursos Próprios' }),
      ...conta(12, { A: 'Pedreiro', B: 'Semana 2', C: 'Mão de Obra', D: 'Etapa 1', E: 650, J: 'Pix', K: 'Recursos Próprios' }),
      ...conta(13, { A: 'Loja B', B: 'Areia – parc. 1/2', C: 'Materiais', D: 'Etapa 1', E: 80, J: 'Boleto', K: 'Recursos Próprios' }),
      ...conta(14, { A: 'Caixa', B: 'Juros de obra 3', C: 'Financiamento Caixa', D: 'Início da Obra', E: { v: 110, f: "'Juros de Obra'!$E$10" }, H: serial('2027-04-10'), J: 'Boleto', K: 'Recursos Próprios' }),
      ...conta(15, { A: 'Caixa', B: 'TAO Etapa 1', C: 'Financiamento Caixa', D: 'Etapa 1', E: { v: 990, f: "'Cronograma Físico-Financeiro'!$M$6" }, J: 'Boleto', K: 'Recursos Próprios' }),
      ...conta(16, { A: 'Cartório', B: 'Escritura', C: 'Materiais', D: 'Início da Obra', E: 300, J: 'Pix', K: 'Recursos Próprios', M: `Lote ${LOTE_FICTICIO}` }),
    },
    'Controle de Caixa': {
      D4: 50000,
      E4: LOTE_FICTICIO,
      A27: serial('2027-01-05'), B27: 'Aporte', C27: 'Aporte de Terceiros', D27: 5000, E27: 'Recebido',
      A28: { v: serial('2027-02-20'), f: "'Cronograma Físico-Financeiro'!O6" }, B28: 'Liberação', D28: 66000,
    },
    'Cronograma Físico-Financeiro': {
      B5: 'Início da Obra', D16: 0.015,
      A6: 1, B6: 'Etapa 1', E6: serial('2027-02-10'), F6: 0.6, H6: serial('2027-02-05'), I6: 0.6, O6: serial('2027-02-20'),
      A7: 2, B7: 'Etapa 2', E7: serial('2027-06-10'), F7: 0.4,
    },
    'Juros de Obra': { B4: 10000, B6: 0.01, E4: 10, B10: serial('2027-03-01'), B11: serial('2027-04-01') },
    'Orçamento': {
      A5: 'Materiais', B5: 1000, A6: 'Mão de Obra', B6: 2000, A7: '(Sem categoria / não listada)', A8: 'TOTAL',
      B20: 150000, A22: 'Fundação', B22: 0.5, D22: 0.2, A23: 'Paredes', B23: 0.5, D23: 0, A24: 'TOTAL',
    },
    Listas: {
      B3: { v: serial('2027-03-15'), f: 'TODAY()' },
      A7: 'Materiais', A8: 'Mão de Obra', A9: 'Financiamento Caixa',
      A11: 'Para criar uma categoria nova, use a linha em branco.',
      C7: 'Início da Obra', C8: 'Etapa 1',
      G7: 'Pix', G8: 'Boleto',
    },
  };
}

describe('Leitor de .xlsx próprio', () => {
  it('lê textos, números, fórmulas e datas', async () => {
    const p = await lerXlsx(await montarXlsx(pastaFicticia()));
    expect(p.abas).toContain('Contas a Pagar');
    expect(p.celula('Contas a Pagar', 'A8').valor).toBe('Loja A');
    expect(p.celula('Contas a Pagar', 'b8').valor).toBe('Cimento – parc. 1/3');
    expect(p.celula('Contas a Pagar', 'E10').valor).toBe(100.01);
    expect(p.celula('Contas a Pagar', 'E14')).toEqual({ valor: 110, formula: "'Juros de Obra'!$E$10" });
    expect(serialParaData(p.celula('Listas', 'B3').valor as number)).toBe('2027-03-15');
    expect(p.celula('Listas', 'Z99')).toEqual({ valor: null });
  });

  it('datas: calendário 1900 e 1904', () => {
    expect(serialParaData(serial('2028-02-29'))).toBe('2028-02-29');
    expect(serialParaData(serial('2027-01-01') - 1462, true)).toBe('2027-01-01');
  });

  it('recusa arquivos que não são planilha', async () => {
    await expect(lerXlsx(new TextEncoder().encode('não sou um xlsx'))).rejects.toBeInstanceOf(ErroPlanilha);
    await expect(lerXlsx(new Uint8Array(31 * 1024 * 1024))).rejects.toThrow(/grande demais/);
  });
});

describe('Agrupamento de parcelas', () => {
  const base = { categoria: 'Materiais', etapa: 'Etapa 1', forma: 'Pix', origem: 'Recursos Próprios' };
  const linha = (n: number, fornecedor: string, descricao: string, valor: number, extra: Partial<LinhaConta> = {}): LinhaConta => ({
    linha: n, fornecedor, descricao, valor, ...base, ...extra,
  });

  it('reconhece os formatos de descrição', () => {
    expect(analisarDescricao('Tijolo – parc. 2/5')).toEqual({ tipo: 'explicito', base: 'Tijolo', numero: 2, total: 5 });
    expect(analisarDescricao('Parcela 3')).toMatchObject({ tipo: 'sequencia', numero: 3, rotulo: 'Parcela' });
    expect(analisarDescricao('INSS da Obra 4')).toMatchObject({ tipo: 'sequencia', base: 'INSS da Obra', numero: 4 });
    expect(analisarDescricao('Escritura')).toMatchObject({ tipo: 'nenhum' });
  });

  it('"Parte 1..3" com valores iguais vira 1 compra; última parcela pode ter centavos a mais', () => {
    const { lancamentos, grupos } = agruparParcelas([
      linha(1, 'Escritório X', 'Parte 1', 1000),
      linha(2, 'Escritório X', 'Parte 2', 1000),
      linha(3, 'Escritório X', 'Parte 3', 1002),
    ]);
    expect(grupos).toHaveLength(1);
    expect(lancamentos[0]!.descricao).toBe('Parte 1 a 3');
    expect(lancamentos[0]!.parcelas.map((p) => p.valor)).toEqual([1000, 1000, 1002]);
  });

  it('NÃO agrupa sequências com valores diferentes (ex.: semanas de mão de obra)', () => {
    const { lancamentos, grupos } = agruparParcelas([
      linha(1, 'Pedreiro', 'Semana 1', 50000),
      linha(2, 'Pedreiro', 'Semana 2', 65000),
    ]);
    expect(grupos).toHaveLength(0);
    expect(lancamentos).toHaveLength(2);
  });

  it('NÃO agrupa parcelamento incompleto nem fornecedores diferentes', () => {
    const { grupos } = agruparParcelas([
      linha(1, 'Loja', 'Areia – parc. 1/3', 100),
      linha(2, 'Loja', 'Areia – parc. 2/3', 100),
      linha(3, 'Loja A', 'Brita – parc. 1/2', 100),
      linha(4, 'Loja B', 'Brita – parc. 2/2', 100),
    ]);
    expect(grupos).toHaveLength(0);
  });

  it('linhas idênticas com vencimentos diferentes viram parcelas', () => {
    const { lancamentos } = agruparParcelas([
      linha(1, 'Ferragens', 'Ferro', 500, { emissao: '2027-01-01', vencimento: '2027-02-01' }),
      linha(2, 'Ferragens', 'Ferro', 500, { emissao: '2027-01-01', vencimento: '2027-03-01' }),
    ]);
    expect(lancamentos).toHaveLength(1);
    expect(lancamentos[0]!.parcelas.map((p) => p.vencimento)).toEqual(['2027-02-01', '2027-03-01']);
  });

  it('o usuário pode recusar um agrupamento', () => {
    const linhas = [linha(5, 'Escritório X', 'Parte 1', 1000), linha(6, 'Escritório X', 'Parte 2', 1000)];
    expect(agruparParcelas(linhas).grupos[0]!.id).toBe('imp-L5');
    const { lancamentos, grupos } = agruparParcelas(linhas, ['imp-L5']);
    expect(grupos).toHaveLength(0);
    expect(lancamentos).toHaveLength(2);
  });
});

describe('Importação da planilha (fictícia)', () => {
  it('importa contas, agrupa parcelas e separa as contas automáticas', async () => {
    const { projeto, relatorio } = importarPlanilha211(await lerXlsx(await montarXlsx(pastaFicticia())));
    expect(relatorio.linhasDeContas).toBe(9);
    expect(relatorio.linhasAutomaticas).toBe(2);
    expect(relatorio.lancamentos).toBe(5); // cimento (3 parcelas) + semana 1 + semana 2 + areia + escritura
    expect(relatorio.grupos).toEqual([
      { id: 'imp-L8', fornecedor: 'Loja A', descricao: 'Cimento', quantidade: 3, total: 30001, linhas: [8, 9, 10] },
    ]);
    const cimento = projeto.lancamentos[0]!;
    expect(cimento.origem).toBe('Recursos Próprios');
    expect(cimento.parcelas[1]!.origem).toBe('Parcela CAIXA'); // só a parcela 2 tinha outra origem
    expect(cimento.parcelas[0]!.pagamento).toEqual({ data: '2027-02-10' });
    expect(cimento.observacoes).toBe('nota 123');
    expect(projeto.caixa.pagamentosAutomaticos).toEqual({ 'juros:2027-03': { data: '2027-04-10' } });
    expect(projeto.caixa.padraoContasAutomaticas).toMatchObject({ fornecedor: 'Caixa', etapaJuros: 'Início da Obra' });
  });

  it('formato 2.12: TAO só sobre o financiamento, TAO digitada do extrato, Juros 2 estimado e etapa futura', async () => {
    const pasta = pastaFicticia();
    const cp = pasta['Contas a Pagar']!;
    // TAO digitada (valor do extrato) em vez da fórmula, paga no dia seguinte à liberação
    Object.assign(cp, { E15: 891.5, H15: serial('2027-02-21'), K15: 'Parcela CAIXA' });
    // Juros 2 numa linha própria da aba Juros (antes de B10), com o valor calculado pela planilha
    Object.assign(cp, { A17: 'Caixa', B17: 'Juros de Obra 2 (ESTIMADO)', C17: 'Financiamento Caixa', D17: 'Início da Obra', E17: { v: 123.45, f: "'Juros de Obra'!$E$9" }, G17: serial('2027-03-10'), J17: 'Boleto', K17: 'Recursos Próprios' });
    // gasto da etapa futura (fora da Caixa)
    Object.assign(cp, { A18: 'Pedreiro', B18: 'Fundação futura', C18: 'Mão de Obra', D18: 'Etapa futura (fora da Caixa)', E18: 1500, H18: serial('2027-01-25'), J18: 'Pix', K18: 'Recursos Próprios' });
    Object.assign(pasta['Cronograma Físico-Financeiro']!, { M4: 'TAO (R$) — 1,5% da parte do financiamento', M6: { v: 900, f: 'ROUND(K6*L6*Resumo!$E$4/$D$15,2)' } });
    Object.assign(pasta.Listas!, { C9: 'Etapa futura (fora da Caixa)' });
    const { projeto, relatorio } = importarPlanilha211(await lerXlsx(await montarXlsx(pasta)));
    expect(projeto.caixa.taoSobreFinanciamento).toBe(true);
    expect(projeto.caixa.valoresReaisAutomaticos?.['tao:1']).toBe(89150);
    expect(projeto.caixa.pagamentosAutomaticos?.['tao:1']).toEqual({ data: '2027-02-21' });
    expect(projeto.lancamentos.some((l) => /^TAO/.test(l.descricao))).toBe(false); // não vira gasto em dobro
    const j2 = projeto.lancamentos.find((l) => /^Juros de Obra 2/.test(l.descricao))!;
    expect(j2.parcelas[0]!.valor).toBe(12345);
    expect(relatorio.avisos.some((a) => /Juros de Obra 2.*edite o valor/.test(a))).toBe(true);
    expect(projeto.etapasForaDoOrcamento).toEqual(['Etapa futura (fora da Caixa)']);
  });

  it('importa CAIXA, entradas, listas e orçamento (sem as linhas técnicas)', async () => {
    const { projeto } = importarPlanilha211(await lerXlsx(await montarXlsx(pastaFicticia())));
    expect(projeto.caixa).toMatchObject({ financiamentoObra: 10000000, fgts: 1000000, recursoProprioObra: 5000000, taoPercentual: 0.015, etapaDoRecursoProprio: 'Início da Obra' });
    expect(projeto.caixa.etapas[0]).toEqual({ numero: 1, nome: 'Etapa 1', mesReferencia: '2027-02-10', percentualPrevisto: 0.6, dataLevantamento: '2027-02-05', percentualMedido: 0.6, dataLiberacao: '2027-02-20' });
    expect(projeto.caixa.juros).toEqual({ taxaMensal: 0.01, encargoBaseReais: 110, primeiroMesEstimado: '2027-03' });
    expect(projeto.entradas).toEqual([{ id: 'imp-E27', data: '2027-01-05', descricao: 'Aporte', origem: 'Aporte de Terceiros', valor: 500000, recebida: true }]);
    expect(projeto.orcamentoPorCategoria).toEqual({ Materiais: 100000, 'Mão de Obra': 200000 });
    expect(projeto.servicosPLS).toHaveLength(2);
    expect(projeto.formasPagamento).toEqual(['Pix', 'Boleto']);
    expect(projeto.categorias).toEqual(['Materiais', 'Mão de Obra', 'Financiamento Caixa']); // a nota de instrução abaixo da lista fica de fora
    expect(projeto.bancos).toEqual([]);
  });

  it('privacidade: o valor do lote não entra no app e a observação que o cita é descartada', async () => {
    const { projeto, relatorio } = importarPlanilha211(await lerXlsx(await montarXlsx(pastaFicticia())));
    const json = JSON.stringify(projeto);
    expect(json).not.toMatch(/77\.?777|7777700/);
    expect(json).not.toMatch(/saldoDevedor|teto|valorContrato|valorLote/i);
    expect(relatorio.avisos.some((a) => /lote/.test(a))).toBe(true);
    expect(citaValorDoLote('Limpeza do lote')).toBe(false);
    expect(citaValorDoLote('Lote R$ 50.000,00')).toBe(true);
  });

  it('relatório: soma bate e diferenças com o Resumo da planilha são apontadas', async () => {
    const { relatorio } = importarPlanilha211(await lerXlsx(await montarXlsx(pastaFicticia())));
    expect(relatorio.hojeDaPlanilha).toBe('2027-03-15');
    expect(relatorio.somaLinhas).toBe(relatorio.somaParcelas);
    expect(relatorio.conferencias[0]!.ok).toBe(true);
    // o Resumo fictício tem totais errados de propósito
    expect(relatorio.conferencias.find((c) => c.item === 'Total já pago')!.ok).toBe(false);
    expect(relatorio.tudoCerto).toBe(false);
  });

  it('recusa planilha em outro formato, com mensagem clara', async () => {
    const p = await lerXlsx(await montarXlsx({ Planilha1: { A1: 'qualquer coisa' } }));
    expect(() => importarPlanilha211(p)).toThrow(/não está no formato.*Abas que faltam/);
  });

  it('data ilegível vira erro com a linha da planilha', async () => {
    const pasta = pastaFicticia();
    pasta['Contas a Pagar']!['G11'] = 'amanhã';
    const p = await lerXlsx(await montarXlsx(pasta));
    expect(() => importarPlanilha211(p)).toThrow(/Contas a Pagar, linha 11/);
  });
});
