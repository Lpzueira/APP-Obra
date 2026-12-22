/**
 * Operações que ALTERAM o projeto: lançar, pagar, desfazer, excluir.
 * Cada função devolve um projeto NOVO (o original não é tocado), para que uma falha
 * no meio nunca deixe dados pela metade e para facilitar desfazer.
 */
import type { Centavos } from './dinheiro';
import { dataValida } from './datas';
import { criarLancamento, type NovoLancamento } from './contas';
import { ORIGENS, type Lancamento, type Pagamento, type Projeto } from './tipos';

export class ErroOperacao extends Error {}

const copiar = (p: Projeto): Projeto => structuredClone(p);

/** Gera um id único para um lançamento novo. */
export function novoId(): string {
  return `L-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function adicionarLancamento(p: Projeto, n: NovoLancamento): { projeto: Projeto; lancamento: Lancamento } {
  if (p.lancamentos.some((l) => l.id === n.id)) throw new ErroOperacao('Este lançamento já existe.');
  const lancamento = criarLancamento(n);
  const novo = copiar(p);
  novo.lancamentos.push(lancamento);
  return { projeto: novo, lancamento };
}

export function excluirLancamento(p: Projeto, id: string): Projeto {
  if (!p.lancamentos.some((l) => l.id === id)) throw new ErroOperacao('Lançamento não encontrado.');
  const novo = copiar(p);
  novo.lancamentos = novo.lancamentos.filter((l) => l.id !== id);
  return novo;
}

function validarPagamento(pg: Pagamento): void {
  if (!dataValida(pg.data)) throw new ErroOperacao('Informe uma data de pagamento válida.');
  if (pg.origem === ORIGENS.aDefinir) throw new ErroOperacao('Escolha de onde saiu o dinheiro.');
}

/**
 * Marca uma conta como paga. `chave` é a do título: "<id>#<parcela>", "tao:N" ou "juros:AAAA-MM".
 * Para TAO e juros, `valorReal` substitui a estimativa pelo valor cobrado de fato.
 */
export function pagarTitulo(p: Projeto, chave: string, pagamento: Pagamento, valorReal?: Centavos): Projeto {
  validarPagamento(pagamento);
  const pg: Pagamento = { data: pagamento.data };
  if (pagamento.banco) pg.banco = pagamento.banco;
  if (pagamento.origem) pg.origem = pagamento.origem;
  const novo = copiar(p);

  if (chave.startsWith('tao:') || chave.startsWith('juros:')) {
    novo.caixa.pagamentosAutomaticos = { ...novo.caixa.pagamentosAutomaticos, [chave]: pg };
    if (valorReal !== undefined) {
      if (!Number.isInteger(valorReal) || valorReal <= 0) throw new ErroOperacao('Valor cobrado inválido.');
      novo.caixa.valoresReaisAutomaticos = { ...novo.caixa.valoresReaisAutomaticos, [chave]: valorReal };
    }
  } else {
    const parc = acharParcela(novo, chave);
    parc.pagamento = pg;
  }
  if (pg.banco && !novo.bancos.includes(pg.banco)) novo.bancos.push(pg.banco);
  return novo;
}

export function desfazerPagamento(p: Projeto, chave: string): Projeto {
  const novo = copiar(p);
  if (chave.startsWith('tao:') || chave.startsWith('juros:')) {
    if (novo.caixa.pagamentosAutomaticos) delete novo.caixa.pagamentosAutomaticos[chave];
  } else {
    delete acharParcela(novo, chave).pagamento;
  }
  return novo;
}

function acharParcela(p: Projeto, chave: string) {
  const i = chave.lastIndexOf('#');
  const id = chave.slice(0, i);
  const numero = Number(chave.slice(i + 1));
  const l = p.lancamentos.find((x) => x.id === id);
  const parc = l?.parcelas.find((x) => x.numero === numero);
  if (!l || !parc) throw new ErroOperacao('Conta não encontrada.');
  return parc;
}

