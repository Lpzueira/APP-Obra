/**
 * Contas a pagar: status, situação, parcelamento, validação e aviso de duplicidade.
 */
import { dividirEmParcelas, type Centavos } from './dinheiro';
import { dataValida, diferencaEmDias, mesDe, somarDias, somarMeses, type DataISO, type MesISO } from './datas';
import { contasAutomaticas } from './caixa';
import type { Lancamento, Origem, Parcela, Projeto, Situacao, Status, Titulo } from './tipos';

/** Pago se tem data de pagamento; Atrasado se venceu antes de hoje; senão Pendente. */
export function statusDo(t: Pick<Titulo, 'pagamento' | 'vencimento'>, hoje: DataISO): Status {
  if (t.pagamento) return 'Pago';
  if (t.vencimento && t.vencimento < hoje) return 'Atrasado';
  return 'Pendente';
}

export function situacaoDo(t: Pick<Titulo, 'pagamento' | 'vencimento'>, hoje: DataISO): Situacao {
  const s = statusDo(t, hoje);
  if (s !== 'Pendente') return s;
  if (!t.vencimento) return 'A pagar (sem vencimento)';
  if (t.vencimento <= somarDias(hoje, 7)) return 'Vence em até 7 dias';
  if (t.vencimento <= somarDias(hoje, 30)) return 'Vence em 8 a 30 dias';
  return 'Vence depois de 30 dias';
}

/** Mês em que o título conta: o do pagamento, ou o do vencimento se ainda não foi pago. */
export function mesDoTitulo(t: Titulo): MesISO | undefined {
  const d = t.pagamento?.data ?? t.vencimento;
  return d ? mesDe(d) : undefined;
}

/** De onde o dinheiro saiu (ou vai sair): a escolha feita no pagamento vale mais que a prevista. */
export function origemEfetiva(t: Titulo): Origem {
  return t.pagamento?.origem ?? t.origem;
}

/** Transforma lançamentos + contas automáticas (TAO, juros) numa lista única de títulos. */
export function titulosDoProjeto(p: Projeto, hoje: DataISO): Titulo[] {
  const manuais = p.lancamentos.flatMap((l) =>
    l.parcelas.map<Titulo>((parc) => ({
      chave: `${l.id}#${parc.numero}`,
      lancamentoId: l.id,
      numero: parc.numero,
      totalParcelas: l.parcelas.length,
      fornecedor: l.fornecedor,
      descricao: l.descricao,
      categoria: l.categoria,
      etapa: l.etapa,
      forma: l.forma,
      origem: parc.origem ?? l.origem,
      valor: parc.valor,
      emissao: parc.emissao ?? l.emissao,
      vencimento: parc.vencimento,
      pagamento: parc.pagamento,
      estimado: false,
    })),
  );
  return [...manuais, ...contasAutomaticas(p.caixa, hoje)];
}

export interface NovoLancamento {
  id: string;
  fornecedor: string;
  descricao: string;
  categoria: string;
  etapa: string;
  forma: string;
  origem: Origem;
  emissao?: DataISO;
  observacoes?: string;
  valorTotal: Centavos;
  quantidadeParcelas: number;
  primeiroVencimento?: DataISO;
}

/** Lança o gasto UMA vez: gera as parcelas mensais sozinho (mesmo dia nos meses seguintes). */
export function criarLancamento(n: NovoLancamento): Lancamento {
  const valores = dividirEmParcelas(n.valorTotal, n.quantidadeParcelas);
  const parcelas: Parcela[] = valores.map((valor, i) => ({
    numero: i + 1,
    valor,
    vencimento: n.primeiroVencimento ? somarMeses(n.primeiroVencimento, i) : undefined,
  }));
  const l: Lancamento = {
    id: n.id,
    fornecedor: n.fornecedor.trim(),
    descricao: n.descricao.trim(),
    categoria: n.categoria,
    etapa: n.etapa,
    forma: n.forma,
    origem: n.origem,
    emissao: n.emissao,
    observacoes: n.observacoes?.trim() || undefined,
    parcelas,
  };
  const erros = validarLancamento(l);
  if (erros.length) throw new Error(erros.join(' '));
  return l;
}

/** Valida um lançamento e devolve mensagens em português simples (lista vazia = tudo certo). */
export function validarLancamento(l: Lancamento): string[] {
  const erros: string[] = [];
  if (!l.fornecedor.trim()) erros.push('Informe o fornecedor.');
  if (!l.categoria) erros.push('Escolha a categoria.');
  if (!l.etapa) erros.push('Escolha a etapa da obra.');
  if (l.emissao !== undefined && !dataValida(l.emissao)) erros.push('Data de emissão inválida.');
  if (l.parcelas.length === 0) erros.push('O lançamento precisa ter pelo menos uma parcela.');
  l.parcelas.forEach((p) => {
    const n = l.parcelas.length > 1 ? ` (parcela ${p.numero})` : '';
    if (!Number.isInteger(p.valor) || p.valor === 0) erros.push(`Valor inválido${n}.`);
    if (p.vencimento !== undefined && !dataValida(p.vencimento)) erros.push(`Vencimento inválido${n}.`);
    if (p.pagamento && !dataValida(p.pagamento.data)) erros.push(`Data de pagamento inválida${n}.`);
  });
  return erros;
}

function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function valorTotal(l: Lancamento): Centavos {
  return l.parcelas.reduce((s, p) => s + p.valor, 0);
}

/**
 * Procura gastos parecidos para evitar lançar duas vezes:
 * mesmo fornecedor e mesmo valor total, com emissão até `janelaDias` de distância.
 */
export function possiveisDuplicados(
  novo: Lancamento,
  existentes: readonly Lancamento[],
  janelaDias = 3,
): Lancamento[] {
  const forn = normalizar(novo.fornecedor);
  const total = valorTotal(novo);
  return existentes.filter((e) => {
    if (e.id === novo.id) return false;
    if (normalizar(e.fornecedor) !== forn || valorTotal(e) !== total) return false;
    if (!novo.emissao || !e.emissao) return true;
    return Math.abs(diferencaEmDias(e.emissao, novo.emissao)) <= janelaDias;
  });
}
