/** Lançar, pagar, desfazer e excluir (dados inventados). */
import {
  adicionarLancamento, desfazerPagamento, excluirLancamento, novoId, pagarTitulo, ErroOperacao,
  calcularResumo, titulosDoProjeto, possiveisDuplicados, ORIGENS,
} from '../src/dominio';
import { projetoExemplo } from './exemplo';

const hoje = '2030-02-05';
const novo = {
  id: 'n1', fornecedor: 'Loja Nova', descricao: 'Porta', categoria: 'Materiais', etapa: 'Etapa 1', forma: 'Cartão',
  origem: ORIGENS.aDefinir, emissao: '2030-02-05', valorTotal: 1_000_00, quantidadeParcelas: 3, primeiroVencimento: '2030-03-10',
};

describe('Lançar', () => {
  it('lança uma vez e as parcelas aparecem sozinhas, sem alterar o projeto original', () => {
    const p = projetoExemplo();
    const antes = JSON.stringify(p);
    const { projeto, lancamento } = adicionarLancamento(p, novo);
    expect(JSON.stringify(p)).toBe(antes);
    expect(lancamento.parcelas.map((x) => [x.valor, x.vencimento])).toEqual([
      [333_33, '2030-03-10'], [333_33, '2030-04-10'], [333_34, '2030-05-10'],
    ]);
    expect(calcularResumo(projeto, hoje).aPagar - calcularResumo(p, hoje).aPagar).toBe(1_000_00);
  });

  it('recusa lançamento inválido e id repetido', () => {
    const p = projetoExemplo();
    expect(() => adicionarLancamento(p, { ...novo, fornecedor: ' ' })).toThrow(/fornecedor/);
    expect(() => adicionarLancamento(p, { ...novo, valorTotal: 0 })).toThrow();
    expect(() => adicionarLancamento(p, { ...novo, id: 'a' })).toThrow(ErroOperacao);
  });

  it('avisa possível duplicidade (mesmo fornecedor e valor, emissão próxima)', () => {
    const { projeto, lancamento } = adicionarLancamento(projetoExemplo(), novo);
    const repetido = adicionarLancamento(projeto, { ...novo, id: 'n2', fornecedor: 'loja  nova', emissao: '2030-02-07' }).lancamento;
    expect(possiveisDuplicados(repetido, projeto.lancamentos).map((l) => l.id)).toEqual([lancamento.id]);
  });

  it('ids novos não se repetem', () => {
    const ids = new Set(Array.from({ length: 500 }, novoId));
    expect(ids.size).toBe(500);
  });
});

describe('Pagar', () => {
  it('paga uma parcela com dia, banco e origem; o banco entra na lista', () => {
    const p = pagarTitulo(projetoExemplo(), 'b#1', { data: '2030-02-04', banco: 'Banco Novo', origem: ORIGENS.parcelaCaixa });
    const t = titulosDoProjeto(p, hoje).find((x) => x.chave === 'b#1')!;
    expect(t.pagamento).toEqual({ data: '2030-02-04', banco: 'Banco Novo', origem: ORIGENS.parcelaCaixa });
    expect(p.bancos).toEqual(['Banco A', 'Banco Novo']);
    const r = calcularResumo(p, hoje);
    expect(r.porOrigem.find((g) => g.nome === ORIGENS.parcelaCaixa)!.pago).toBeGreaterThanOrEqual(2_000_00);
  });

  it('exige escolher a origem quando ela está "a definir" e uma data válida', () => {
    expect(() => pagarTitulo(projetoExemplo(), 'b#1', { data: '2030-02-04', origem: ORIGENS.aDefinir })).toThrow(/de onde saiu/);
    expect(() => pagarTitulo(projetoExemplo(), 'b#1', { data: '2030-02-31' })).toThrow(/data/);
    expect(() => pagarTitulo(projetoExemplo(), 'x#9', { data: '2030-02-04' })).toThrow(/não encontrada/);
  });

  it('paga TAO/juros e guarda o valor real cobrado no lugar da estimativa', () => {
    const p0 = projetoExemplo();
    const juros = titulosDoProjeto(p0, hoje).find((t) => t.automatico === 'juros')!;
    const p = pagarTitulo(p0, juros.chave, { data: '2030-02-10' }, 123_45);
    const t = titulosDoProjeto(p, hoje).find((x) => x.chave === juros.chave)!;
    expect(t.pagamento?.data).toBe('2030-02-10');
    expect(t.valor).toBe(123_45);
    expect(t.estimado).toBe(false);
    expect(() => pagarTitulo(p0, juros.chave, { data: '2030-02-10' }, -1)).toThrow(/inválido/);
  });

  it('desfazer pagamento volta ao estado anterior', () => {
    const p0 = projetoExemplo();
    const p1 = desfazerPagamento(pagarTitulo(p0, 'b#1', { data: '2030-02-04' }), 'b#1');
    expect(titulosDoProjeto(p1, hoje).find((x) => x.chave === 'b#1')!.pagamento).toBeUndefined();
    // TAO de etapa liberada: desfazer um pagamento manual volta ao desconto automático do dia da liberação
    const tao = desfazerPagamento(pagarTitulo(p0, 'tao:1', { data: '2030-02-04' }), 'tao:1');
    const t = titulosDoProjeto(tao, hoje).find((x) => x.chave === 'tao:1')!;
    expect([t.pagamento?.data, t.descontadaNaLiberacao]).toEqual([p0.caixa.etapas[0]!.dataLiberacao, true]);
    const tao2 = desfazerPagamento(pagarTitulo(p0, 'tao:2', { data: '2030-02-04' }), 'tao:2');
    expect(titulosDoProjeto(tao2, hoje).find((x) => x.chave === 'tao:2')!.pagamento).toBeUndefined();
  });
});

describe('Excluir', () => {
  it('remove o lançamento inteiro (todas as parcelas)', () => {
    const p = excluirLancamento(projetoExemplo(), 'c');
    expect(titulosDoProjeto(p, hoje).some((t) => t.lancamentoId === 'c')).toBe(false);
    expect(() => excluirLancamento(p, 'c')).toThrow(ErroOperacao);
  });
});
