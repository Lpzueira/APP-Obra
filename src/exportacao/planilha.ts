/**
 * Exporta o projeto para Excel no formato da planilha "Controle de Projeto 2.x":
 * mesmas abas e colunas principais, fórmulas funcionando (com o resultado já calculado)
 * e SEM o valor do lote. O arquivo pode ser importado de volta no app.
 *
 * Privacidade: não há célula para o valor do lote, o valor total do contrato, o saldo devedor
 * nem a "dívida total" — os juros usam só a taxa mensal e o encargo base.
 */
import {
  ORIGENS,
  calcularResumo,
  jurosEstimados,
  liberacoes,
  origemEfetiva,
  statusDo,
  titulosDoProjeto,
  dataUsada,
  totalALiberar,
  type Centavos,
  type DataISO,
  type Projeto,
  type Titulo,
} from '../dominio';
import { escrever as w, gerarXlsx, novaAba, type AbaEscrita } from './xlsx-escrita';
import { ABA_GAVETA } from '../importacao/planilha211';

const A = {
  contas: 'Contas a Pagar',
  caixa: 'Controle de Caixa',
  cron: 'Cronograma Físico-Financeiro',
  juros: 'Juros de Obra',
  orc: 'Orçamento',
  resumo: 'Resumo',
  listas: 'Listas',
} as const;
const q = (aba: string) => `'${aba}'`;

/** "AAAA-MM-DD" → número de série de data do Excel. */
export function dataParaSerial(d: DataISO): number {
  const [a, m, dia] = d.split('-').map(Number) as [number, number, number];
  return (Date.UTC(a, m - 1, dia) - Date.UTC(1899, 11, 30)) / 86_400_000;
}

const R = (c: Centavos) => c / 100; // centavos → reais (número do Excel)
const data = (d: DataISO | undefined) => (d ? { v: dataParaSerial(d), e: 'data' as const } : undefined);

export function montarAbas(p: Projeto, hoje: DataISO): AbaEscrita[] {
  const r = calcularResumo(p, hoje);
  const titulos = titulosDoProjeto(p, hoje);
  const manuais = titulos.filter((t) => !t.automatico);
  const libs = liberacoes(p.caixa, hoje);
  const juros = jurosEstimados(p.caixa);

  // ---------------- Listas
  const listas = novaAba(A.listas, { A: 24, C: 26, E: 24, G: 20, I: 20 });
  w(listas, 'A1', 'LISTAS (opções usadas nas outras abas)', 'titulo');
  w(listas, 'A3', 'Hoje:');
  w(listas, 'B3', { f: 'TODAY()', v: dataParaSerial(hoje), e: 'data' });
  const origens: string[] = Object.values(ORIGENS);
  ([['A', 'Categorias', p.categorias], ['C', 'Etapas da obra', p.etapasGasto], ['E', 'Origem do recurso', origens],
    ['G', 'Forma de pagamento', p.formasPagamento], ['I', 'Bancos', p.bancos]] as const).forEach(([col, titulo, itens]) => {
    w(listas, `${col}6`, titulo, 'cabecalho');
    itens.forEach((x, i) => w(listas, `${col}${7 + i}`, x));
  });

  // ---------------- Cronograma
  const cron = novaAba(A.cron, { A: 10, B: 18, C: 16, E: 13, F: 12, G: 12, H: 14, I: 12, J: 12, K: 16, L: 10, M: 14, N: 16, O: 14, P: 26, Q: 14 });
  const n = libs.length;
  const fimEt = 5 + n; // última linha de etapa
  const linTotal = fimEt + 1;
  const linTotalLib = linTotal + 2; // "Total a liberar" (D)
  const linTao = linTotal + 3; // "TAO por liberação" (D)
  const linAvanco = linTotal + 4;
  w(cron, 'A1', 'CRONOGRAMA FÍSICO-FINANCEIRO — MEDIÇÕES E LIBERAÇÕES', 'titulo');
  w(cron, 'A2', 'Exportado do APP OBRA. % medido na etapa = quanto a etapa acrescentou ao acumulado da PLS.', 'nota');
  ['Etapa Nº', 'Descrição', 'Valor previsto da etapa (R$)', '', 'Mês ref. (PLS)', '% previsto na etapa', '% previsto acumulado',
    'Data levantamento PLS', '% medido na etapa', '% medido acumulado', 'Valor bruto a liberar (R$)', 'TAO (%)',
    p.caixa.taoSobreFinanciamento ? 'TAO (R$) — só da parte do financiamento' : 'TAO (R$)',
    'Valor recebido na liberação (R$)', 'Data da liberação (crédito)', 'Status', 'Data usada nas projeções']
    .forEach((t, i) => t && w(cron, `${String.fromCharCode(65 + i)}4`, t, 'cabecalho'));
  w(cron, 'A5', 0);
  w(cron, 'B5', p.caixa.etapaDoRecursoProprio ?? 'Início da Obra');
  w(cron, 'C5', { f: `${q(A.caixa)}!$D$4`, v: R(p.caixa.recursoProprioObra), e: 'dinheiro' });
  w(cron, 'P5', 'Recurso próprio do contrato (vem do Controle de Caixa D4)', 'nota');
  let acPrev = 0;
  let acMed = 0;
  const reais = p.caixa.valoresReaisAutomaticos ?? {};
  libs.forEach((l, i) => {
    const e = l.etapa;
    const L = 6 + i;
    acPrev += e.percentualPrevisto;
    if (e.percentualMedido !== undefined) acMed += e.percentualMedido;
    w(cron, `A${L}`, e.numero);
    w(cron, `B${L}`, e.nome);
    w(cron, `C${L}`, { f: `ROUND(F${L}*$D$${linTotalLib},2)`, v: R(Math.round(totalALiberar(p.caixa) * e.percentualPrevisto)), e: 'dinheiro' });
    w(cron, `E${L}`, data(e.mesReferencia));
    w(cron, `F${L}`, { v: e.percentualPrevisto, e: 'percentual' });
    w(cron, `G${L}`, { f: `SUM($F$6:F${L})`, v: acPrev, e: 'percentual' });
    w(cron, `H${L}`, data(e.dataLevantamento));
    if (e.percentualMedido !== undefined) w(cron, `I${L}`, { v: e.percentualMedido, e: 'percentual' });
    w(cron, `J${L}`, { f: `IF(I${L}="","",SUM($I$6:I${L}))`, v: e.percentualMedido !== undefined ? acMed : '', e: 'percentual' });
    const fK = L === fimEt
      ? `IF(I${L}="",MAX(0,$D$${linTotalLib}-SUM(K6:K${L - 1})),ROUND(I${L}*$D$${linTotalLib},2))`
      : `ROUND(IF(I${L}="",F${L},I${L})*$D$${linTotalLib},2)`;
    w(cron, `K${L}`, { f: n === 1 ? `ROUND(IF(I${L}="",1,I${L})*$D$${linTotalLib},2)` : fK, v: R(l.bruto), e: 'dinheiro' });
    w(cron, `L${L}`, { f: `$D$${linTao}`, v: p.caixa.taoPercentual, e: 'percentual' });
    const tao = reais[`tao:${e.numero}`];
    const fTao = p.caixa.taoSobreFinanciamento ? `ROUND(K${L}*L${L}*${A.resumo}!$E$4/$D$${linTotalLib},2)` : `ROUND(K${L}*L${L},2)`;
    w(cron, `M${L}`, tao !== undefined ? { v: R(tao), e: 'dinheiro' } : { f: fTao, v: R(l.tao), e: 'dinheiro' });
    w(cron, `N${L}`, e.valorRecebidoReal !== undefined ? { v: R(e.valorRecebidoReal), e: 'dinheiro' } : { f: `K${L}`, v: R(l.bruto), e: 'dinheiro' });
    w(cron, `O${L}`, data(e.dataLiberacao));
    w(cron, `P${L}`, {
      f: `IF(O${L}<>"","Liberado",IF(I${L}<>"","Medido – aguardando crédito",IF(E${L}<${q(A.listas)}!$B$3,"Medição atrasada","Previsto")))`,
      v: l.status,
    });
    w(cron, `Q${L}`, { f: `IF(O${L}<>"",O${L},E${L})`, v: dataParaSerial(dataUsada(e)), e: 'data' });
  });
  w(cron, `B${linTotal}`, 'TOTAL', 'cabecalho');
  w(cron, `F${linTotal}`, { f: `SUM(F6:F${fimEt})`, v: acPrev, e: 'percentual' });
  w(cron, `I${linTotal}`, { f: `SUM(I6:I${fimEt})`, v: acMed, e: 'percentual' });
  w(cron, `K${linTotal}`, { f: `SUM(K6:K${fimEt})`, v: R(libs.reduce((s, l) => s + l.bruto, 0)), e: 'total' });
  w(cron, `M${linTotal}`, { f: `SUM(M6:M${fimEt})`, v: R(libs.reduce((s, l) => s + (reais[`tao:${l.etapa.numero}`] ?? l.tao), 0)), e: 'total' });
  w(cron, `N${linTotal}`, { f: `SUM(N6:N${fimEt})`, v: R(libs.reduce((s, l) => s + (l.etapa.valorRecebidoReal ?? l.bruto), 0)), e: 'total' });
  w(cron, `A${linTotalLib}`, 'Total a liberar na obra: financiamento + FGTS (R$)');
  w(cron, `D${linTotalLib}`, { f: `${A.resumo}!$E$4+${A.resumo}!$E$5`, v: R(totalALiberar(p.caixa)), e: 'dinheiro' });
  w(cron, `A${linTao}`, p.caixa.taoSobreFinanciamento
    ? 'TAO por liberação (% sobre a parte do financiamento, descontada pela CAIXA no dia da liberação)'
    : 'TAO por liberação (% do valor liberado, descontada pela CAIXA no dia da liberação)');
  w(cron, `D${linTao}`, { v: p.caixa.taoPercentual, e: 'percentual' });
  w(cron, `A${linAvanco}`, 'Avanço físico medido pela CAIXA (última PLS)');
  w(cron, `D${linAvanco}`, { f: `IF(COUNT(J6:J${fimEt})=0,0,MAX(J6:J${fimEt}))`, v: r.avancoMedido, e: 'percentual' });
  const rCron = (col: string) => `${q(A.cron)}!$${col}$6:$${col}$${fimEt}`;

  // ---------------- Juros de Obra
  const jo = novaAba(A.juros, { A: 34, B: 14, C: 22, D: 30, E: 16, F: 14 });
  const j = p.caixa.juros;
  w(jo, 'A1', 'JUROS DE OBRA (estimativa mês a mês)', 'titulo');
  w(jo, 'A2', 'Encargo = encargo base + taxa × financiamento já liberado. O saldo devedor e a dívida total não são exportados.', 'nota');
  if (j) {
    w(jo, 'A4', 'Saldo de referência (não exportado)');
    w(jo, 'B4', 0);
    w(jo, 'D4', 'Encargo base mensal, já com a parte fixa (R$)');
    w(jo, 'E4', { v: j.encargoBaseReais, e: 'dinheiro' });
    w(jo, 'A6', 'Taxa mensal sobre o financiamento liberado (juros + TR + MIP)');
    w(jo, 'B6', j.taxaMensal);
    ['Cobrança', 'Mês de referência', 'Financiamento liberado acumulado (R$)', '', 'Juros (R$)', 'Vencimento previsto']
      .forEach((t, i) => t && w(jo, `${String.fromCharCode(65 + i)}8`, t, 'cabecalho'));
    juros.forEach((x, i) => {
      const L = 10 + i;
      const real = reais[`juros:${x.mesReferencia}`];
      w(jo, `A${L}`, `Juros de obra – ref. ${x.mesReferencia.slice(5, 7)}/${x.mesReferencia.slice(0, 4)}${real === undefined ? ' (estimado)' : ''}`);
      w(jo, `B${L}`, { v: dataParaSerial(`${x.mesReferencia}-01`), e: 'mes' });
      w(jo, `C${L}`, {
        f: `SUMIFS(${rCron('K')},${rCron('Q')},"<="&EOMONTH(B${L},0))*${A.resumo}!$E$4/(${A.resumo}!$E$4+${A.resumo}!$E$5)`,
        v: R(x.financiamentoLiberadoAcumulado), e: 'dinheiro',
      });
      w(jo, `E${L}`, real !== undefined ? { v: R(real), e: 'dinheiro' } : { f: `ROUND(C${L}*$B$6+$E$4,2)`, v: R(x.valor), e: 'dinheiro' });
      w(jo, `F${L}`, { f: `DATE(YEAR(B${L}),MONTH(B${L})+1,10)`, v: dataParaSerial(x.vencimento), e: 'data' });
    });
    if (juros.length) {
      const fim = 9 + juros.length;
      w(jo, `A${fim + 1}`, 'TOTAL', 'cabecalho');
      w(jo, `E${fim + 1}`, { f: `SUM(E10:E${fim})`, v: R(juros.reduce((s, x) => s + (reais[`juros:${x.mesReferencia}`] ?? x.valor), 0)), e: 'total' });
    }
  }
  const linJuros = new Map(juros.map((x, i) => [`juros:${x.mesReferencia}`, 10 + i]));

  // ---------------- Contas a Pagar
  const abaDeContas = (nome: string, titulo: string, nota: string) => {
    const a = novaAba(nome, { A: 28, B: 36, C: 20, D: 18, E: 13, F: 12, G: 12, H: 12, I: 10, J: 14, K: 20, L: 9, M: 36, P: 18 });
    a.congelarAte = 7;
    w(a, 'A1', titulo, 'titulo');
    w(a, 'A2', nota, 'nota');
    ['Fornecedor / Prestador', 'Descrição', 'Categoria', 'Etapa da Obra', 'Valor (R$)', 'Data Emissão', 'Data Vencimento',
      'Data do Pagamento', 'Status (auto)', 'Forma de Pagamento', 'Origem do Recurso', 'Mês (auto)', 'Observações']
      .forEach((t, i) => w(a, `${String.fromCharCode(65 + i)}7`, t, 'cabecalho'));
    w(a, 'P7', 'Banco do pagamento', 'cabecalho');
    return a;
  };
  const cp = abaDeContas(A.contas, 'CONTAS A PAGAR — TODOS OS GASTOS DA OBRA',
    'Exportado do APP OBRA. Compras parceladas aparecem uma linha por parcela ("– parc. X/N"). Linhas de TAO e juros vêm das abas Cronograma e Juros.');
  const naGaveta = (t: Titulo) => !!p.etapasForaDoOrcamento?.includes(t.etapa);
  let L = 8;
  const linhaConta = (t: Titulo, valor: { v: number; f?: string }, descricao: string, obs?: string, aba = cp) => {
    const cp = aba;
    w(cp, `A${L}`, t.fornecedor);
    w(cp, `B${L}`, descricao);
    w(cp, `C${L}`, t.categoria);
    w(cp, `D${L}`, t.etapa);
    w(cp, `E${L}`, { ...valor, e: 'dinheiro' });
    w(cp, `F${L}`, data(t.emissao));
    w(cp, `G${L}`, data(t.vencimento));
    w(cp, `H${L}`, data(t.pagamento?.data));
    w(cp, `I${L}`, { f: `IF($H${L}<>"","Pago",IF(AND($G${L}<>"",$G${L}<${q(A.listas)}!$B$3),"Atrasado","Pendente"))`, v: statusDo(t, hoje) });
    w(cp, `J${L}`, t.forma);
    w(cp, `K${L}`, t.pagamento ? origemEfetiva(t) : t.origem);
    const d = t.pagamento?.data ?? t.vencimento;
    w(cp, `L${L}`, {
      f: `IF($H${L}<>"",DATE(YEAR($H${L}),MONTH($H${L}),1),IF($G${L}<>"",DATE(YEAR($G${L}),MONTH($G${L}),1),""))`,
      v: d ? dataParaSerial(`${d.slice(0, 7)}-01`) : '', e: 'mes',
    });
    w(cp, `M${L}`, obs);
    w(cp, `P${L}`, t.pagamento?.banco);
    L++;
  };
  const obsDe = new Map(p.lancamentos.map((l) => [l.id, l.observacoes]));
  const descricaoDe = (t: Titulo) => (t.totalParcelas > 1 ? `${t.descricao} – parc. ${t.numero}/${t.totalParcelas}` : t.descricao);
  for (const t of manuais.filter((x) => !naGaveta(x))) linhaConta(t, { v: R(t.valor) }, descricaoDe(t), obsDe.get(t.lancamentoId!));
  for (const t of titulos.filter((x) => x.automatico === 'tao')) {
    const n = Number(t.chave.slice(4));
    const linha = libs.findIndex((l) => l.etapa.numero === n) + 6;
    linhaConta(t, { v: R(t.valor), f: `${q(A.cron)}!$M$${linha}` }, t.descricao);
  }
  for (const t of titulos.filter((x) => x.automatico === 'juros')) {
    linhaConta(t, { v: R(t.valor), f: `${q(A.juros)}!$E$${linJuros.get(t.chave)}` }, t.descricao);
  }
  const fimCp = Math.max(8, L - 1);

  // ---------------- Gaveta da etapa futura: aba própria, fora de todas as fórmulas da obra
  const gaveta = manuais.filter(naGaveta);
  let abaGaveta: AbaEscrita | undefined;
  if (gaveta.length) {
    abaGaveta = abaDeContas(ABA_GAVETA, 'ETAPA 2 (ADIANTADO) — FORA DOS VALORES DA OBRA ATUAL',
      'Pago com recurso próprio para adiantar a próxima etapa. Não entra no caixa, nos totais nem no orçamento das outras abas.');
    L = 8;
    for (const t of gaveta) linhaConta(t, { v: R(t.valor) }, descricaoDe(t), obsDe.get(t.lancamentoId!), abaGaveta);
    const fim = L - 1;
    w(abaGaveta, `D${L + 1}`, 'TOTAL', 'cabecalho');
    w(abaGaveta, `E${L + 1}`, { f: `SUM(E8:E${fim})`, v: R(gaveta.reduce((s2, t) => s2 + t.valor, 0)), e: 'total' });
  }
  const rc = (col: string) => `${q(A.contas)}!$${col}$8:$${col}$${fimCp}`;

  // ---------------- Controle de Caixa
  const cx = novaAba(A.caixa, { A: 14, B: 44, C: 20, D: 14, E: 11, F: 40 });
  w(cx, 'A1', 'CONTROLE DE CAIXA — ENTRADAS', 'titulo');
  w(cx, 'A2', 'As saídas vêm da aba Contas a Pagar. As liberações da CAIXA vêm do Cronograma. O valor do lote não é exportado.', 'nota');
  w(cx, 'A4', 'Recurso próprio para a obra (R$):');
  w(cx, 'D4', { v: R(p.caixa.recursoProprioObra), e: 'dinheiro' });
  ['Data', 'Descrição', 'Origem do Recurso', 'Valor (R$)', 'Status', 'Observações'].forEach((t, i) => w(cx, `${String.fromCharCode(65 + i)}26`, t, 'cabecalho'));
  let E = 27;
  for (const en of p.entradas) {
    w(cx, `A${E}`, data(en.data));
    w(cx, `B${E}`, en.descricao);
    w(cx, `C${E}`, en.origem);
    w(cx, `D${E}`, { v: R(en.valor), e: 'dinheiro' });
    w(cx, `E${E}`, en.recebida ? 'Recebido' : 'Previsto');
    E++;
  }
  libs.forEach((l, i) => {
    const c = 6 + i;
    const cr = `${q(A.cron)}!`;
    w(cx, `A${E}`, { f: `IF(${cr}O${c}<>"",${cr}O${c},${cr}E${c})`, v: dataParaSerial(l.data), e: 'data' });
    w(cx, `B${E}`, `Liberação CAIXA – ${l.etapa.nome} (financiamento + FGTS)`);
    w(cx, `C${E}`, ORIGENS.parcelaCaixa);
    w(cx, `D${E}`, { f: `${cr}N${c}`, v: R(l.recebido), e: 'dinheiro' });
    w(cx, `E${E}`, { f: `IF(${cr}O${c}<>"","Recebido","Previsto")`, v: l.liberada ? 'Recebido' : 'Previsto' });
    E++;
  });
  const fimCx = Math.max(27, E - 1);
  const rx = (col: string) => `${q(A.caixa)}!$${col}$27:$${col}$${fimCx}`;

  // ---------------- Orçamento
  const oc = novaAba(A.orc, { A: 34, B: 16, C: 18, D: 16, E: 12 });
  w(oc, 'A1', 'ORÇAMENTO', 'titulo');
  ['Categoria', 'Orçado (R$)', 'Comprometido (pago + a pagar)', 'Saldo do orçado (R$)', '% consumido'].forEach((t, i) => w(oc, `${String.fromCharCode(65 + i)}4`, t, 'cabecalho'));
  const cats = [...p.categorias.filter((c) => c in p.orcamentoPorCategoria), ...Object.keys(p.orcamentoPorCategoria).filter((c) => !p.categorias.includes(c))];
  cats.forEach((c, i) => {
    const l = 5 + i;
    const g = r.porCategoria.find((x) => x.nome === c);
    const orcado = p.orcamentoPorCategoria[c]!;
    w(oc, `A${l}`, c);
    w(oc, `B${l}`, { v: R(orcado), e: 'dinheiro' });
    // etapas fora do orçamento (ex.: etapa futura) não consomem o orçado
    const noOrcado = g?.saldoDoOrcado !== undefined ? orcado - g.saldoDoOrcado : (g?.total ?? 0);
    w(oc, `C${l}`, { f: `SUMIFS(${rc('E')},${rc('C')},A${l})`, v: R(noOrcado), e: 'dinheiro' });
    w(oc, `D${l}`, { f: `B${l}-C${l}`, v: R(orcado - noOrcado), e: 'dinheiro' });
    w(oc, `E${l}`, { f: `IFERROR(C${l}/B${l},0)`, v: orcado ? noOrcado / orcado : 0, e: 'percentual' });
  });
  const linTotOc = 5 + cats.length;
  w(oc, `A${linTotOc}`, 'TOTAL', 'cabecalho');
  w(oc, `B${linTotOc}`, { f: `SUM(B5:B${linTotOc - 1})`, v: R(cats.reduce((s, c) => s + p.orcamentoPorCategoria[c]!, 0)), e: 'total' });
  const linObra = Math.max(20, linTotOc + 2);
  w(oc, `A${linObra}`, 'Valor da obra no contrato (R$)');
  w(oc, `B${linObra}`, { v: R(p.valorObraPLS), e: 'dinheiro' });
  ['Serviço (PLS)', 'Peso', 'Valor do serviço (R$)', '% executado'].forEach((t, i) => w(oc, `${String.fromCharCode(65 + i)}${linObra + 1}`, t, 'cabecalho'));
  p.servicosPLS.forEach((s, i) => {
    const l = linObra + 2 + i;
    w(oc, `A${l}`, s.nome);
    w(oc, `B${l}`, { v: s.peso, e: 'percentual' });
    w(oc, `C${l}`, { f: `ROUND($B$${linObra}*B${l},2)`, v: Math.round(p.valorObraPLS * s.peso) / 100, e: 'dinheiro' });
    w(oc, `D${l}`, { v: s.percentualExecutado, e: 'percentual' });
  });
  w(oc, `A${linObra + 2 + p.servicosPLS.length}`, 'TOTAL', 'cabecalho');

  // ---------------- Resumo
  const rs = novaAba(A.resumo, { A: 3, B: 40, C: 16, D: 16, E: 44, F: 4, G: 8, H: 16 });
  const pagoPor = (o: string) => r.porOrigem.find((g) => g.nome === o)?.pago ?? 0;
  w(rs, 'A1', 'RESUMO DA OBRA', 'titulo');
  w(rs, 'A2', 'Painel automático: tudo vem das outras abas. Exportado do APP OBRA — o valor do lote não é exportado.', 'nota');
  w(rs, 'B4', 'Financiamento a liberar na obra (R$):');
  w(rs, 'E4', { v: R(p.caixa.financiamentoObra), e: 'dinheiro' });
  w(rs, 'G4', 'Hoje:');
  w(rs, 'H4', { f: `${A.listas}!$B$3`, v: dataParaSerial(hoje), e: 'data' });
  w(rs, 'B5', 'FGTS a liberar com as medições (R$):');
  w(rs, 'E5', { v: R(p.caixa.fgts), e: 'dinheiro' });
  w(rs, 'B6', 'ORÇAMENTO E GASTOS', 'cabecalho');
  w(rs, 'E6', 'CAIXA E FINANCIAMENTO', 'cabecalho');
  const linhasResumo: [string, string, { f: string; v: number }, 'dinheiro' | 'percentual'][] = [
    ['B7', 'Orçamento total da obra', { f: `${A.orc}!$B$${linTotOc}`, v: R(r.orcamentoTotal) }, 'dinheiro'],
    ['B8', 'Total já pago', { f: `SUMIFS(${rc('E')},${rc('I')},"Pago")`, v: R(r.pago) }, 'dinheiro'],
    ['B9', 'A pagar (pendente + atrasado)', { f: `SUMIFS(${rc('E')},${rc('I')},"<>Pago")`, v: R(r.aPagar) }, 'dinheiro'],
    ['B10', 'Total comprometido (pago + a pagar)', { f: 'C8+C9', v: R(r.comprometido) }, 'dinheiro'],
    ['B11', '% do orçamento já pago', { f: 'IFERROR(C8/C7,0)', v: r.percentualPagoDoOrcamento }, 'percentual'],
    ['B12', 'Avanço físico medido (PLS CAIXA)', { f: `${q(A.cron)}!$D$${linAvanco}`, v: r.avancoMedido }, 'percentual'],
    ['E7', 'Saldo atual em caixa', { f: `${q(A.caixa)}!$D$4+SUMIFS(${rx('D')},${rx('E')},"Recebido")-C8`, v: R(r.saldoAtual) }, 'dinheiro'],
    ['E8', 'Saldo projetado (contas em aberto + liberações previstas)', { f: `H7+SUMIFS(${rx('D')},${rx('E')},"Previsto")-C9`, v: R(r.saldoProjetado) }, 'dinheiro'],
    ['E9', 'Total liberado pela CAIXA (bruto)', { f: `SUMIFS(${rCron('K')},${rCron('O')},"<>")`, v: R(r.liberadoBruto) }, 'dinheiro'],
    ['E10', 'Saldo a liberar pela CAIXA (financiamento + FGTS)', { f: 'E4+E5-H9', v: R(r.saldoALiberar) }, 'dinheiro'],
    ['E11', 'Pago com recursos próprios', { f: `SUMIFS(${rc('E')},${rc('I')},"Pago",${rc('K')},"${ORIGENS.proprio}")`, v: R(pagoPor(ORIGENS.proprio)) }, 'dinheiro'],
    ['E12', 'Pago com parcela da CAIXA', { f: `SUMIFS(${rc('E')},${rc('I')},"Pago",${rc('K')},"${ORIGENS.parcelaCaixa}")`, v: R(pagoPor(ORIGENS.parcelaCaixa)) }, 'dinheiro'],
  ];
  for (const [ref, rot, val, est] of linhasResumo) {
    const [col, lin] = [ref[0]!, ref.slice(1)];
    w(rs, ref, rot);
    w(rs, `${col === 'B' ? 'C' : 'H'}${lin}`, { ...val, e: est });
  }
  w(rs, 'B14', 'ALERTAS DE PAGAMENTO', 'cabecalho');
  ['Situação', 'Qtd. de contas', 'Valor (R$)'].forEach((t, i) => w(rs, `${'BCD'[i]}15`, t, 'cabecalho'));
  const hojeRef = `${A.listas}!$B$3`;
  const alertas: [string, string, { quantidade: number; valor: Centavos }][] = [
    ['Contas atrasadas', `${rc('I')},"Atrasado"`, r.alertas.atrasadas],
    ['Vencem nos próximos 7 dias', `${rc('I')},"Pendente",${rc('G')},">="&${hojeRef},${rc('G')},"<="&(${hojeRef}+7)`, r.alertas.proximos7Dias],
    ['Vencem nos próximos 30 dias', `${rc('I')},"Pendente",${rc('G')},">="&${hojeRef},${rc('G')},"<="&(${hojeRef}+30)`, r.alertas.proximos30Dias],
  ];
  alertas.forEach(([rot, crit, c], i) => {
    const l = 16 + i;
    w(rs, `B${l}`, rot);
    w(rs, `C${l}`, { f: `COUNTIFS(${crit})`, v: c.quantidade });
    w(rs, `D${l}`, { f: `SUMIFS(${rc('E')},${crit})`, v: R(c.valor), e: 'dinheiro' });
  });
  let l2 = 21;
  const tabela = (titulo: string, col: string, grupos: { nome: string; pago: Centavos; aPagar: Centavos }[]) => {
    w(rs, `B${l2}`, titulo, 'cabecalho');
    w(rs, `C${l2}`, 'Pago (R$)', 'cabecalho');
    w(rs, `D${l2}`, 'A pagar (R$)', 'cabecalho');
    l2++;
    for (const g of grupos.filter((x) => !x.nome.startsWith('('))) {
      w(rs, `B${l2}`, g.nome);
      w(rs, `C${l2}`, { f: `SUMIFS(${rc('E')},${rc(col)},B${l2},${rc('I')},"Pago")`, v: R(g.pago), e: 'dinheiro' });
      w(rs, `D${l2}`, { f: `SUMIFS(${rc('E')},${rc(col)},B${l2},${rc('I')},"<>Pago")`, v: R(g.aPagar), e: 'dinheiro' });
      l2++;
    }
    l2++;
  };
  tabela('Gasto por categoria', 'C', r.porCategoria);
  tabela('Gasto por etapa da obra', 'D', r.porEtapa);
  tabela('Gasto por origem do recurso', 'K', r.porOrigem);

  // ---------------- Instruções
  const ins = novaAba('Instruções', { A: 110 });
  [
    ['APP OBRA — planilha exportada', 'titulo'],
    [`Gerada em ${hoje.split('-').reverse().join('/')}. As fórmulas são recalculadas ao abrir no Excel.`],
    ['O valor do lote, o valor total do contrato e o saldo devedor NÃO são exportados.'],
    ['Para voltar ao app: Mais → Importar planilha de novo (substitui os dados do app pelos desta planilha).'],
    ['Compras parceladas aparecem uma linha por parcela, com "– parc. X/N" na descrição; o app junta de novo ao importar.'],
    ['Não exportados: o checklist da vistoria.'],
  ].forEach(([t, e], i) => w(ins, `A${1 + i * 2}`, t, (e as 'titulo') ?? 'normal'));

  return [ins, rs, cp, ...(abaGaveta ? [abaGaveta] : []), cx, cron, jo, oc, listas];
}

export function exportarPlanilha(p: Projeto, hoje: DataISO): Uint8Array<ArrayBuffer> {
  return gerarXlsx(montarAbas(p, hoje));
}
