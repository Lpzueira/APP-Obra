/**
 * Importa a planilha "Controle de Projeto 2.x" para o modelo do APP OBRA.
 *
 * Privacidade: as células com o valor do lote (Resumo e Controle de Caixa, área do contrato)
 * NUNCA são lidas. O saldo devedor da aba Juros de Obra é lido só para calcular o
 * "encargo base" e é descartado em seguida. Observações que citem o lote com valor
 * em dinheiro não são importadas.
 */
import { formatarReais, reaisParaCentavos, type Centavos } from '../dominio/dinheiro';
import type { DataISO } from '../dominio/datas';
import type {
  ConfigCaixa,
  Entrada,
  EtapaCaixa,
  Pagamento,
  Projeto,
  ServicoPLS,
} from '../dominio/tipos';
import { calcularResumo } from '../dominio/resumo';
import { agruparParcelas, type GrupoParcelas, type LinhaConta } from './agrupar';
import { ErroPlanilha, serialParaData, type PlanilhaLida, type ValorCelula } from './xlsx';

/** Aba separada com a gaveta da etapa futura (escrita pelo app ao exportar). */
export const ABA_GAVETA = 'Etapa 2 (adiantado)';
const DESLOCAMENTO_GAVETA = 100_000;

const ABAS = {
  resumo: 'Resumo',
  contas: 'Contas a Pagar',
  caixa: 'Controle de Caixa',
  cronograma: 'Cronograma Físico-Financeiro',
  juros: 'Juros de Obra',
  orcamento: 'Orçamento',
  listas: 'Listas',
} as const;

const LINHAS_CONTAS = { de: 8, ate: 2000 };
const LINHAS_ENTRADAS = { de: 27, ate: 500 };

export interface Conferencia {
  item: string;
  planilha: Centavos;
  app: Centavos;
  ok: boolean;
}

export interface RelatorioImportacao {
  /** Data "de hoje" gravada na planilha, usada para conferir os totais. */
  hojeDaPlanilha?: DataISO;
  linhasDeContas: number;
  linhasAutomaticas: number;
  lancamentos: number;
  grupos: GrupoParcelas[];
  entradas: number;
  etapas: number;
  /** Soma de todas as linhas lidas × soma de todas as parcelas criadas. */
  somaLinhas: Centavos;
  somaParcelas: Centavos;
  conferencias: Conferencia[];
  avisos: string[];
  /** true quando todas as conferências batem. */
  tudoCerto: boolean;
}

export interface OpcoesImportacao {
  /** Grupos (ids do relatório) que o usuário prefere manter como linhas separadas. */
  naoAgrupar?: readonly string[];
}

// ------------------------------------------------------------ leitura de células

function texto(v: ValorCelula): string {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

function data(v: ValorCelula, data1904: boolean, onde: string): DataISO | undefined {
  if (v === null || v === '') return undefined;
  if (typeof v === 'number') return serialParaData(v, data1904);
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
  throw new ErroPlanilha(`Data que não consegui entender em ${onde}: "${s}".`);
}

function dinheiro(v: ValorCelula, onde: string): Centavos {
  if (v === null || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(n)) throw new ErroPlanilha(`Valor que não consegui entender em ${onde}: "${texto(v)}".`);
  return reaisParaCentavos(n);
}

function numero(v: ValorCelula): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

/** Texto que cita o lote junto com um valor em dinheiro. */
export function citaValorDoLote(s: string): boolean {
  return /\blote\b/i.test(s) && /(r\$\s*)?\d{1,3}(\.\d{3})+(,\d{2})?|r\$\s*\d|\d{4,}/i.test(s);
}

// ------------------------------------------------------------ importação

export function importarPlanilha211(p: PlanilhaLida, opcoes: OpcoesImportacao = {}) {
  const faltando = Object.values(ABAS).filter((a) => !p.abas.includes(a));
  if (faltando.length) {
    throw new ErroPlanilha(
      `Esta planilha não está no formato "Controle de Projeto 2.x". Abas que faltam: ${faltando.join(', ')}.`,
    );
  }
  const c = (aba: string, ref: string) => p.celula(aba, ref);
  const v = (aba: string, ref: string) => c(aba, ref).valor;
  const d1904 = p.data1904;
  const avisos: string[] = [];

  const limparObs = (s: string, onde: string): string | undefined => {
    if (!s) return undefined;
    if (citaValorDoLote(s)) {
      avisos.push(`Observação de ${onde} não importada porque cita o lote com um valor.`);
      return undefined;
    }
    return s;
  };

  // --- Listas
  const lista = (col: string) => {
    const r: string[] = [];
    // A lista termina na primeira linha em branco (abaixo dela a planilha tem notas de instrução).
    for (let i = 7; i <= 200; i++) {
      const t = texto(v(ABAS.listas, `${col}${i}`));
      if (!t) break;
      if (!r.includes(t)) r.push(t);
    }
    return r;
  };
  const categorias = lista('A');
  const etapasGasto = lista('C');
  const formasPagamento = lista('G');
  const bancos = /banco/i.test(texto(v(ABAS.listas, 'I6'))) ? lista('I') : [];

  // --- Cronograma (etapas da CAIXA)
  const cr = ABAS.cronograma;
  const etapas: EtapaCaixa[] = [];
  const valoresReais: Record<string, Centavos> = {};
  /** Linha cuja coluna A começa com o rótulo (para achar campos que mudam de lugar). */
  const linhaDoRotulo = (aba: string, rotulo: RegExp, de: number, ate: number): number | undefined => {
    for (let i = de; i <= ate; i++) if (rotulo.test(texto(v(aba, `A${i}`)))) return i;
    return undefined;
  };
  for (let i = 6; i <= 60; i++) {
    const n = numero(v(cr, `A${i}`));
    if (n === undefined) break;
    const onde = `Cronograma, linha ${i}`;
    const e: EtapaCaixa = {
      numero: n,
      nome: texto(v(cr, `B${i}`)) || `Etapa ${n}`,
      mesReferencia: data(v(cr, `E${i}`), d1904, onde) ?? '',
      percentualPrevisto: numero(v(cr, `F${i}`)) ?? 0,
    };
    const lev = data(v(cr, `H${i}`), d1904, onde);
    if (lev) e.dataLevantamento = lev;
    const med = numero(v(cr, `I${i}`));
    if (med !== undefined && texto(v(cr, `I${i}`)) !== '') e.percentualMedido = med;
    const lib = data(v(cr, `O${i}`), d1904, onde);
    if (lib) e.dataLiberacao = lib;
    // Valores digitados à mão (sem fórmula) são valores reais: crédito recebido e TAO cobrada.
    const celN = c(cr, `N${i}`);
    if (lib && !celN.formula && texto(celN.valor) !== '') e.valorRecebidoReal = dinheiro(celN.valor, onde);
    const celM = c(cr, `M${i}`);
    if (!celM.formula && texto(celM.valor) !== '') valoresReais[`tao:${n}`] = dinheiro(celM.valor, onde);
    if (!e.mesReferencia) throw new ErroPlanilha(`Etapa ${n} sem mês de referência (${onde}).`);
    etapas.push(e);
  }
  if (!etapas.length) throw new ErroPlanilha('Não encontrei as etapas da CAIXA no Cronograma.');

  // --- Juros de obra: lemos o saldo devedor só para o cálculo e não guardamos.
  const jo = ABAS.juros;
  const taxa = numero(v(jo, 'B6'));
  const primeiroMes = data(v(jo, 'B10'), d1904, 'Juros de Obra B10');
  const mesesJuros = new Map<number, string>(); // linha da aba Juros → "AAAA-MM"
  for (let i = 10; i <= 80; i++) {
    const m = data(v(jo, `B${i}`), d1904, `Juros de Obra B${i}`);
    if (!m) break;
    mesesJuros.set(i, m.slice(0, 7));
    const celE = c(jo, `E${i}`);
    if (!celE.formula && texto(celE.valor) !== '') valoresReais[`juros:${m.slice(0, 7)}`] = dinheiro(celE.valor, `Juros de Obra E${i}`);
  }
  let juros: ConfigCaixa['juros'];
  if (taxa !== undefined && primeiroMes) {
    const encargoBaseReais = (numero(v(jo, 'B4')) ?? 0) * taxa + (numero(v(jo, 'E4')) ?? 0);
    juros = { taxaMensal: taxa, encargoBaseReais, primeiroMesEstimado: primeiroMes.slice(0, 7) };
  }

  // --- Contas a pagar
  const cp = ABAS.contas;
  const linhas: LinhaConta[] = [];
  const pagamentosAutomaticos: Record<string, Pagamento> = {};
  let padraoAuto: { fornecedor: string; categoria: string; forma: string; origem: string; etapaJuros?: string } | undefined;
  let linhasAutomaticas = 0;
  const colunaBanco = /banco/i.test(texto(v(cp, 'P7')));
  let somaLinhas = 0;
  // A gaveta da etapa futura pode vir na própria aba de contas (planilha 2.12) ou numa aba só dela
  // (planilha exportada pelo app). As duas são lidas do mesmo jeito.
  const etapasDaGaveta = new Set<string>();
  let foraNaAbaContas = false;
  const lerAbaDeContas = (cp: string, gaveta: boolean) => {
  let vazias = 0;
  for (let i = LINHAS_CONTAS.de; i <= LINHAS_CONTAS.ate && vazias < 50; i++) {
    const fornecedor = texto(v(cp, `A${i}`));
    const valorCel = c(cp, `E${i}`);
    if (!fornecedor && /^total$/i.test(texto(v(cp, `D${i}`)))) continue; // linha de total da aba da gaveta
    if (!fornecedor && texto(valorCel.valor) === '') {
      vazias++;
      continue;
    }
    vazias = 0;
    const onde = `${cp}, linha ${i}`;
    const pagoEm = data(v(cp, `H${i}`), d1904, onde);
    const f = valorCel.formula ?? '';
    let refJuros = /Juros de Obra'?!\$?E\$?(\d+)/i.exec(f);
    const refTao = /Cronograma[^!]*'?!\$?M\$?(\d+)/i.exec(f);
    // TAO com o valor digitado (extrato) em vez da fórmula: continua sendo a TAO automática da etapa
    const taoDigitada = !refTao && !valorCel.formula ? /^TAO\s+Etapa\s+(\d+)\b/i.exec(texto(v(cp, `B${i}`))) : null;
    if (refJuros && !mesesJuros.has(Number(refJuros[1]))) {
      // Juros que a planilha estima numa linha própria (ex.: Juros 2 com pró-rata): vira um lançamento
      // com o valor calculado pela planilha; quando o boleto chegar, edite o valor no app.
      avisos.push(`${texto(v(cp, `B${i}`))}: entrou como conta normal com o valor estimado pela planilha (${formatarReais(dinheiro(valorCel.valor, onde))}). Quando o boleto chegar, edite o valor no app.`);
      refJuros = null;
    }
    if (taoDigitada) {
      const n = Number(taoDigitada[1]);
      valoresReais[`tao:${n}`] = dinheiro(valorCel.valor, onde);
    }
    if (refJuros || refTao || taoDigitada) {
      // Conta automática: o app recalcula sozinho; só guardamos o pagamento, se houver.
      linhasAutomaticas++;
      const base = {
        fornecedor,
        categoria: texto(v(cp, `C${i}`)),
        forma: texto(v(cp, `J${i}`)),
        origem: texto(v(cp, `K${i}`)),
      };
      if (refJuros && !padraoAuto?.etapaJuros) padraoAuto = { ...base, etapaJuros: texto(v(cp, `D${i}`)) };
      if (!padraoAuto) padraoAuto = base;
      if (pagoEm) {
        let chave: string | undefined;
        if (refJuros) {
          const mes = mesesJuros.get(Number(refJuros[1]));
          if (mes) chave = `juros:${mes}`;
        } else if (refTao) {
          const n = numero(v(cr, `A${refTao[1]}`));
          if (n !== undefined) chave = `tao:${n}`;
        } else if (taoDigitada) {
          chave = `tao:${taoDigitada[1]}`;
        }
        const banco = colunaBanco ? texto(v(cp, `P${i}`)) : '';
        if (chave) pagamentosAutomaticos[chave] = banco ? { data: pagoEm, banco } : { data: pagoEm };
        else avisos.push(`Pagamento da ${onde} não reconhecido; confira depois no app.`);
      }
      continue;
    }
    const valor = dinheiro(valorCel.valor, onde);
    somaLinhas += valor;
    const linha: LinhaConta = {
      linha: gaveta ? DESLOCAMENTO_GAVETA + i : i, // número único: as duas abas começam na linha 8
      fornecedor,
      descricao: texto(v(cp, `B${i}`)),
      categoria: texto(v(cp, `C${i}`)),
      etapa: texto(v(cp, `D${i}`)),
      forma: texto(v(cp, `J${i}`)),
      origem: texto(v(cp, `K${i}`)),
      valor,
    };
    const emissao = data(v(cp, `F${i}`), d1904, onde);
    if (emissao) linha.emissao = emissao;
    const venc = data(v(cp, `G${i}`), d1904, onde);
    if (venc) linha.vencimento = venc;
    if (pagoEm) {
      linha.pagamento = { data: pagoEm };
      const banco = colunaBanco ? texto(v(cp, `P${i}`)) : '';
      if (banco) linha.pagamento.banco = banco;
    }
    const obs = limparObs(texto(v(cp, `M${i}`)), onde);
    if (obs) linha.observacoes = obs;
    if (citaValorDoLote(`${linha.fornecedor} ${linha.descricao}`)) {
      avisos.push(`A descrição da ${onde} parece citar o valor do lote. Revise esse lançamento no app.`);
    }
    linhas.push(linha);
    if (gaveta) etapasDaGaveta.add(linha.etapa);
    else if (/fora da (caixa|obra)/i.test(linha.etapa)) foraNaAbaContas = true;
  }
  };
  lerAbaDeContas(ABAS.contas, false);
  if (p.abas.includes(ABA_GAVETA)) lerAbaDeContas(ABA_GAVETA, true);
  const { lancamentos, grupos } = agruparParcelas(linhas, opcoes.naoAgrupar);

  // --- Entradas (as liberações da CAIXA vêm do cronograma e são ignoradas aqui)
  const cx = ABAS.caixa;
  const entradas: Entrada[] = [];
  let vazias = 0;
  for (let i = LINHAS_ENTRADAS.de; i <= LINHAS_ENTRADAS.ate && vazias < 30; i++) {
    const a = c(cx, `A${i}`);
    if (texto(a.valor) === '' && texto(v(cx, `D${i}`)) === '') {
      vazias++;
      continue;
    }
    vazias = 0;
    if (/Cronograma/i.test(a.formula ?? '')) continue;
    const onde = `Controle de Caixa, linha ${i}`;
    entradas.push({
      id: `imp-E${i}`,
      data: data(a.valor, d1904, onde) ?? '',
      descricao: texto(v(cx, `B${i}`)),
      origem: texto(v(cx, `C${i}`)),
      valor: dinheiro(v(cx, `D${i}`), onde),
      recebida: texto(v(cx, `E${i}`)).toLowerCase() === 'recebido',
    });
    if (!entradas[entradas.length - 1]!.data) avisos.push(`Entrada sem data na ${onde}.`);
    limparObs(texto(v(cx, `F${i}`)), onde); // observações de entradas não são importadas; só checamos o lote
  }

  // --- Orçamento e PLS
  const oc = ABAS.orcamento;
  const orcamentoPorCategoria: Record<string, Centavos> = {};
  const linObra = linhaDoRotulo(oc, /^valor da obra/i, 5, 120) ?? 20;
  for (let i = 5; i < linObra; i++) {
    const nome = texto(v(oc, `A${i}`));
    if (!nome || /^total/i.test(nome)) break;
    if (nome.startsWith('(')) continue; // linha técnica "(Sem categoria / não listada)"
    orcamentoPorCategoria[nome] = dinheiro(v(oc, `B${i}`), `Orçamento, linha ${i}`);
  }
  const servicosPLS: ServicoPLS[] = [];
  for (let i = linObra + 2; i <= linObra + 60; i++) {
    const nome = texto(v(oc, `A${i}`));
    if (!nome || /^total/i.test(nome)) break;
    servicosPLS.push({ nome, peso: numero(v(oc, `B${i}`)) ?? 0, percentualExecutado: numero(v(oc, `D${i}`)) ?? 0 });
  }

  const padrao = padraoAuto ?? { fornecedor: 'Caixa', categoria: 'Financiamento Caixa', forma: 'Transferência', origem: 'Recursos Próprios' };
  const caixa: ConfigCaixa = {
    financiamentoObra: dinheiro(v(ABAS.resumo, 'E4'), 'Resumo E4'),
    fgts: dinheiro(v(ABAS.resumo, 'E5'), 'Resumo E5'),
    recursoProprioObra: dinheiro(v(cx, 'D4'), 'Controle de Caixa D4'),
    taoPercentual: numero(v(cr, `D${linhaDoRotulo(cr, /^TAO (por libera|\(%)/i, 6, 120) ?? 16}`)) ?? 0.015,
    etapas,
    padraoContasAutomaticas: {
      fornecedor: padrao.fornecedor,
      categoria: padrao.categoria,
      forma: padrao.forma,
      origem: padrao.origem,
      etapaJuros: padrao.etapaJuros ?? etapasGasto[0] ?? '',
    },
  };
  const etapaRP = texto(v(cr, 'B5'));
  if (etapaRP) caixa.etapaDoRecursoProprio = etapaRP;
  if (juros) caixa.juros = juros;
  if (Object.keys(pagamentosAutomaticos).length) caixa.pagamentosAutomaticos = pagamentosAutomaticos;
  if (Object.keys(valoresReais).length) caixa.valoresReaisAutomaticos = valoresReais;
  // Planilha 2.12+: TAO só sobre a parte do financiamento (fórmula do Cronograma usa Resumo!E4)
  const formulaTao = c(cr, 'M6').formula ?? '';
  if (/Resumo'?!\$?E\$?4/i.test(formulaTao) || /financiamento/i.test(texto(v(cr, 'M4')))) caixa.taoSobreFinanciamento = true;

  const projeto: Projeto = {
    categorias,
    formasPagamento,
    bancos: [...new Set([...bancos, ...linhas.flatMap((l) => (l.pagamento?.banco ? [l.pagamento.banco] : []))])],
    etapasGasto,
    orcamentoPorCategoria,
    categoriasConstrucao: ['Materiais', 'Mão de Obra', 'Equipamentos'].filter((x) => categorias.includes(x)),
    valorObraPLS: dinheiro(v(oc, `B${linObra}`), `Orçamento B${linObra}`),
    servicosPLS,
    lancamentos,
    entradas,
    caixa,
  };
  // Etapas pagas por fora da obra financiada (planilha 2.12: "Etapa futura (fora da Caixa)")
  const fora = [...new Set([...etapasGasto.filter((e) => /fora da (caixa|obra)/i.test(e)), ...etapasDaGaveta])];
  for (const e of fora) if (!etapasGasto.includes(e)) etapasGasto.push(e);
  if (fora.length) projeto.etapasForaDoOrcamento = fora;

  // --- Relatório "entrou tudo?"
  const somaParcelas = lancamentos.reduce((s, l) => s + l.parcelas.reduce((x, p) => x + p.valor, 0), 0);
  const hojeDaPlanilha = data(v(ABAS.listas, 'B3'), d1904, 'Listas B3');
  const conferencias: Conferencia[] = [
    { item: 'Soma das contas', planilha: somaLinhas, app: somaParcelas, ok: somaLinhas === somaParcelas },
  ];
  if (hojeDaPlanilha) {
    // A planilha 2.11 cobra a TAO no dia 10 do mês seguinte; o app desconta no dia da liberação.
    // Para conferir se ENTROU TUDO, os totais são comparados usando a regra da planilha.
    // A planilha 2.12 soma a etapa futura no caixa; o app a guarda na gaveta. A conferência usa a regra da planilha.
    const comoNaPlanilha: Projeto = { ...projeto, caixa: { ...projeto.caixa, taoNoDiaDaLiberacao: false } };
    const r = calcularResumo(comoNaPlanilha, hojeDaPlanilha, { incluirForaDaObra: foraNaAbaContas });
    const noApp = calcularResumo(projeto, hojeDaPlanilha);
    const diferencaTao = calcularResumo(comoNaPlanilha, hojeDaPlanilha).saldoAtual - noApp.saldoAtual;
    if (foraNaAbaContas && noApp.foraDaObra.pago + noApp.foraDaObra.aPagar > 0) {
      const g = noApp.foraDaObra;
      avisos.push(
        `Os gastos de "${g.etapas.join('", "')}" (${formatarReais(g.pago + g.aPagar)}) foram para a gaveta da Etapa 2: ficam fora do saldo e de todos os valores da obra atual. Por isso o saldo de hoje no app fica ${formatarReais(g.pago)} maior que o da planilha.`,
      );
    }
    if (diferencaTao > 0)
      avisos.push(
        `A planilha ainda mostra ${formatarReais(diferencaTao)} de TAO de etapa já liberada como "a pagar". No app, a TAO é descontada no dia da liberação, então o saldo de hoje fica ${formatarReais(diferencaTao)} menor que o da planilha.`,
      );
    const conferir = (item: string, ref: string, app: Centavos) => {
      const planilha = dinheiro(v(ABAS.resumo, ref), `Resumo ${ref}`);
      conferencias.push({ item, planilha, app, ok: planilha === app });
    };
    conferir('Total já pago', 'C8', r.pago);
    conferir('Total a pagar', 'C9', r.aPagar);
    conferir('Saldo atual em caixa', 'H7', r.saldoAtual);
    conferir('Saldo projetado', 'H8', r.saldoProjetado);
    conferir('Liberado pela CAIXA', 'H9', r.liberadoBruto);
  } else {
    avisos.push('A planilha não tem a data de hoje (Listas B3); conferi só a soma das contas.');
  }

  const relatorio: RelatorioImportacao = {
    linhasDeContas: linhas.length + linhasAutomaticas,
    linhasAutomaticas,
    lancamentos: lancamentos.length,
    grupos,
    entradas: entradas.length,
    etapas: etapas.length,
    somaLinhas,
    somaParcelas,
    conferencias,
    avisos,
    tudoCerto: conferencias.every((x) => x.ok),
  };
  if (hojeDaPlanilha) relatorio.hojeDaPlanilha = hojeDaPlanilha;
  return { projeto, relatorio };
}
