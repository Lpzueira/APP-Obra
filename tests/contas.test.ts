import {
  ORIGENS,
  criarLancamento,
  origemEfetiva,
  possiveisDuplicados,
  situacaoDo,
  statusDo,
  titulosDoProjeto,
  validarLancamento,
  type NovoLancamento,
} from '../src/dominio';
import { projetoExemplo } from './exemplo';

const HOJE = '2030-02-01';

describe('status e situação de uma conta', () => {
  it('pago, atrasado ou pendente', () => {
    expect(statusDo({ pagamento: { data: '2030-01-01' }, vencimento: '2029-12-01' }, HOJE)).toBe('Pago');
    expect(statusDo({ vencimento: '2030-01-31' }, HOJE)).toBe('Atrasado');
    expect(statusDo({ vencimento: HOJE }, HOJE)).toBe('Pendente'); // vence hoje ainda não atrasou
    expect(statusDo({}, HOJE)).toBe('Pendente');
  });

  it('agrupa por prazo como o filtro da planilha', () => {
    expect(situacaoDo({ vencimento: '2030-02-08' }, HOJE)).toBe('Vence em até 7 dias');
    expect(situacaoDo({ vencimento: '2030-02-09' }, HOJE)).toBe('Vence em 8 a 30 dias');
    expect(situacaoDo({ vencimento: '2030-03-03' }, HOJE)).toBe('Vence em 8 a 30 dias');
    expect(situacaoDo({ vencimento: '2030-03-04' }, HOJE)).toBe('Vence depois de 30 dias');
    expect(situacaoDo({}, HOJE)).toBe('A pagar (sem vencimento)');
  });
});

const base: NovoLancamento = {
  id: 'x', fornecedor: '  Loja Fictícia ', descricao: 'Telhas', categoria: 'Materiais', etapa: 'Etapa 2',
  forma: 'Cartão', origem: ORIGENS.aDefinir, emissao: '2030-01-20',
  valorTotal: 1_890_00, quantidadeParcelas: 3, primeiroVencimento: '2030-02-10',
};

describe('lançar um gasto uma vez só', () => {
  it('gera as parcelas mensais sozinho', () => {
    const l = criarLancamento(base);
    expect(l.fornecedor).toBe('Loja Fictícia');
    expect(l.parcelas).toEqual([
      { numero: 1, valor: 630_00, vencimento: '2030-02-10' },
      { numero: 2, valor: 630_00, vencimento: '2030-03-10' },
      { numero: 3, valor: 630_00, vencimento: '2030-04-10' },
    ]);
  });

  it('recusa lançamento incompleto com mensagens claras', () => {
    expect(() => criarLancamento({ ...base, fornecedor: ' ' })).toThrow('Informe o fornecedor.');
    expect(() => criarLancamento({ ...base, valorTotal: 0, quantidadeParcelas: 1 })).toThrow('Valor inválido.');
    const l = criarLancamento(base);
    expect(validarLancamento({ ...l, categoria: '', parcelas: [] })).toEqual([
      'Escolha a categoria.',
      'O lançamento precisa ter pelo menos uma parcela.',
    ]);
    expect(validarLancamento({ ...l, emissao: '2030-02-31' })).toContain('Data de emissão inválida.');
  });

  it('avisa quando parece gasto repetido', () => {
    const existente = criarLancamento({ ...base, id: 'antigo', fornecedor: 'LOJA FICTICIA', emissao: '2030-01-18' });
    const longe = criarLancamento({ ...base, id: 'longe', emissao: '2029-12-01' });
    const outroValor = criarLancamento({ ...base, id: 'outro', valorTotal: 1_000_00 });
    const novo = criarLancamento(base);
    expect(possiveisDuplicados(novo, [existente, longe, outroValor, novo]).map((l) => l.id)).toEqual(['antigo']);
  });
});

describe('títulos do projeto', () => {
  it('achata parcelas e inclui TAO e juros automáticos', () => {
    const t = titulosDoProjeto(projetoExemplo(), HOJE);
    expect(t.filter((x) => !x.automatico)).toHaveLength(5);
    expect(t.filter((x) => x.automatico === 'tao')).toHaveLength(3);
    const areia2 = t.find((x) => x.chave === 'c#2')!;
    expect([areia2.numero, areia2.totalParcelas]).toEqual([2, 2]);
  });

  it('a origem escolhida no pagamento vale mais que a prevista', () => {
    const t = titulosDoProjeto(projetoExemplo(), HOJE);
    expect(origemEfetiva(t.find((x) => x.chave === 'c#1')!)).toBe(ORIGENS.parcelaCaixa);
    expect(origemEfetiva(t.find((x) => x.chave === 'c#2')!)).toBe(ORIGENS.aDefinir);
  });
});
