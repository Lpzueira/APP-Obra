/**
 * Junta linhas de parcelas (uma por linha na planilha) em UM lançamento com N parcelas.
 *
 * Só agrupa quando tem certeza; na dúvida, mantém as linhas separadas. Regras:
 *  A) "Descrição – parc. 2/12": precisa ter todas as parcelas 1..12.
 *  B) "Parcela 2", "Parte 3", "Etapa 4" ou "Nome 5": numeração 1..N completa e valores iguais
 *     (só a última pode diferir por centavos de arredondamento). Assim "Semana 1, 2, 3"
 *     de mão de obra, com valores diferentes, NÃO vira parcelamento.
 *  C) Descrição idêntica: mesmo valor, mesma emissão e vencimentos diferentes.
 * Em todos os casos: mesmo fornecedor, categoria, etapa e forma de pagamento.
 */
import type { Centavos } from '../dominio/dinheiro';
import type { DataISO } from '../dominio/datas';
import type { Lancamento, Origem, Pagamento, Parcela } from '../dominio/tipos';

export interface LinhaConta {
  linha: number;
  fornecedor: string;
  descricao: string;
  categoria: string;
  etapa: string;
  forma: string;
  origem: Origem;
  valor: Centavos;
  emissao?: DataISO;
  vencimento?: DataISO;
  pagamento?: Pagamento;
  observacoes?: string;
}

export interface GrupoParcelas {
  id: string; // id do lançamento criado
  fornecedor: string;
  descricao: string;
  quantidade: number;
  total: Centavos;
  linhas: number[];
}

type Analise =
  | { tipo: 'explicito'; base: string; numero: number; total: number }
  | { tipo: 'sequencia'; base: string; numero: number; rotulo: string }
  | { tipo: 'nenhum'; base: string };

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function analisarDescricao(d: string): Analise {
  const s = d.trim();
  const a = /^(.*?)\s*[–—-]\s*parc(?:ela)?\.?\s*(\d+)\s*\/\s*(\d+)\s*$/i.exec(s);
  if (a) return { tipo: 'explicito', base: a[1]!.trim(), numero: Number(a[2]), total: Number(a[3]) };
  const b = /^(.*?)\b(parcela|parte|etapa)\s+(\d+)\s*$/i.exec(s);
  if (b) {
    const prefixo = b[1]!.trim();
    return { tipo: 'sequencia', base: `${prefixo} ${b[2]!}`.trim(), numero: Number(b[3]), rotulo: prefixo ? '' : b[2]! };
  }
  const c = /^(.*\D)\s(\d+)$/.exec(s);
  if (c) return { tipo: 'sequencia', base: c[1]!.trim(), numero: Number(c[2]), rotulo: '' };
  return { tipo: 'nenhum', base: s };
}

interface Candidato {
  linha: LinhaConta;
  analise: Analise;
}

function numerosCompletos(ns: number[], n: number): boolean {
  const ordenados = [...ns].sort((x, y) => x - y);
  return ordenados.length === n && ordenados.every((v, i) => v === i + 1);
}

/** Decide se o grupo é um parcelamento confiável e devolve as linhas em ordem de parcela. */
function validarGrupo(g: Candidato[]): Candidato[] | undefined {
  if (g.length < 2) return undefined;
  const a = g[0]!.analise;
  if (a.tipo === 'explicito') {
    const total = a.total;
    if (!g.every((c) => c.analise.tipo === 'explicito' && c.analise.total === total)) return undefined;
    const nums = g.map((c) => (c.analise as { numero: number }).numero);
    if (!numerosCompletos(nums, total)) return undefined;
    return [...g].sort((x, y) => (x.analise as { numero: number }).numero - (y.analise as { numero: number }).numero);
  }
  if (a.tipo === 'sequencia') {
    const ordem = [...g].sort(
      (x, y) => (x.analise as { numero: number }).numero - (y.analise as { numero: number }).numero,
    );
    if (!numerosCompletos(ordem.map((c) => (c.analise as { numero: number }).numero), ordem.length)) return undefined;
    const base = ordem[0]!.linha.valor;
    const iguais = ordem.slice(0, -1).every((c) => c.linha.valor === base);
    const ultima = ordem[ordem.length - 1]!.linha.valor;
    if (!iguais || Math.abs(ultima - base) >= ordem.length) return undefined;
    return ordem;
  }
  const venc = g.map((c) => c.linha.vencimento);
  if (venc.some((v) => !v) || new Set(venc).size !== g.length) return undefined;
  return [...g].sort((x, y) => (x.linha.vencimento! < y.linha.vencimento! ? -1 : 1));
}

function maisFrequente<T>(xs: T[]): T {
  const cont = new Map<T, number>();
  for (const x of xs) cont.set(x, (cont.get(x) ?? 0) + 1);
  return [...cont.entries()].sort((a, b) => b[1] - a[1])[0]![0];
}

function juntarObservacoes(obs: (string | undefined)[]): string | undefined {
  const partes: string[] = [];
  for (const o of obs) {
    for (const p of (o ?? '').split(' | ').map((x) => x.trim())) if (p && !partes.includes(p)) partes.push(p);
  }
  return partes.length ? partes.join('\n') : undefined;
}

function lancamentoUnico(l: LinhaConta): Lancamento {
  const parcela: Parcela = { numero: 1, valor: l.valor };
  if (l.vencimento) parcela.vencimento = l.vencimento;
  if (l.pagamento) parcela.pagamento = l.pagamento;
  const r: Lancamento = {
    id: `imp-L${l.linha}`,
    fornecedor: l.fornecedor,
    descricao: l.descricao,
    categoria: l.categoria,
    etapa: l.etapa,
    forma: l.forma,
    origem: l.origem,
    parcelas: [parcela],
  };
  if (l.emissao) r.emissao = l.emissao;
  if (l.observacoes) r.observacoes = l.observacoes;
  return r;
}

function lancamentoAgrupado(ordem: Candidato[]): Lancamento {
  const linhas = ordem.map((c) => c.linha);
  const p = linhas[0]!;
  const a = ordem[0]!.analise;
  const origem = maisFrequente(linhas.map((l) => l.origem));
  const emissoes = linhas.map((l) => l.emissao).filter((e): e is DataISO => !!e);
  const emissao = emissoes.length ? maisFrequente(emissoes) : undefined;
  const descricao =
    a.tipo === 'sequencia' && a.rotulo ? `${a.rotulo} 1 a ${linhas.length}` : a.base || p.descricao;
  const parcelas: Parcela[] = linhas.map((l, i) => {
    const parc: Parcela = { numero: i + 1, valor: l.valor };
    if (l.vencimento) parc.vencimento = l.vencimento;
    if (l.pagamento) parc.pagamento = l.pagamento;
    if (l.origem !== origem) parc.origem = l.origem;
    if (l.emissao && l.emissao !== emissao) parc.emissao = l.emissao;
    return parc;
  });
  const r: Lancamento = {
    id: `imp-L${p.linha}`,
    fornecedor: p.fornecedor,
    descricao,
    categoria: p.categoria,
    etapa: p.etapa,
    forma: p.forma,
    origem,
    parcelas,
  };
  if (emissao) r.emissao = emissao;
  const obs = juntarObservacoes(linhas.map((l) => l.observacoes));
  if (obs) r.observacoes = obs;
  return r;
}

/**
 * Agrupa as linhas. `naoAgrupar` recebe ids de grupos (ex.: "imp-L47") que o usuário
 * preferiu manter como linhas separadas.
 */
export function agruparParcelas(
  linhas: readonly LinhaConta[],
  naoAgrupar: readonly string[] = [],
): { lancamentos: Lancamento[]; grupos: GrupoParcelas[] } {
  const candidatos = new Map<string, Candidato[]>();
  for (const linha of linhas) {
    const analise = analisarDescricao(linha.descricao);
    const extra = analise.tipo === 'nenhum' ? `|${linha.valor}|${linha.emissao ?? ''}` : '';
    const chave = [linha.fornecedor, analise.base, linha.categoria, linha.etapa, linha.forma, analise.tipo]
      .map(normalizar)
      .join('|') + extra;
    const lista = candidatos.get(chave) ?? [];
    lista.push({ linha, analise });
    candidatos.set(chave, lista);
  }

  const usados = new Set<number>();
  const porPrimeiraLinha = new Map<number, Lancamento>();
  const grupos: GrupoParcelas[] = [];
  for (const g of candidatos.values()) {
    const ordem = validarGrupo(g);
    if (!ordem) continue;
    const l = lancamentoAgrupado(ordem);
    if (naoAgrupar.includes(l.id)) continue;
    const nums = ordem.map((c) => c.linha.linha);
    nums.forEach((n) => usados.add(n));
    porPrimeiraLinha.set(Math.min(...nums), l);
    grupos.push({
      id: l.id,
      fornecedor: l.fornecedor,
      descricao: l.descricao,
      quantidade: l.parcelas.length,
      total: l.parcelas.reduce((s, x) => s + x.valor, 0),
      linhas: nums,
    });
  }
  for (const linha of linhas) {
    if (!usados.has(linha.linha)) porPrimeiraLinha.set(linha.linha, lancamentoUnico(linha));
  }
  const lancamentos = [...porPrimeiraLinha.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l);
  grupos.sort((a, b) => Math.min(...a.linhas) - Math.min(...b.linhas));
  return { lancamentos, grupos };
}
