/** Contas, pagar e novo gasto: lógica das telas (dados inventados). */
import { lerReais } from '../src/app/formulario';
import { listarContas, painelConta, telaContas } from '../src/app/telas-contas';
import { rascunhoInicial, textoParcelas, telaNovo, fornecedoresConhecidos } from '../src/app/telas-novo';
import { pagarTitulo, titulosDoProjeto } from '../src/dominio';
import { projetoExemplo } from './exemplo';

const hoje = '2030-02-05';

describe('Valor digitado', () => {
  it.each([
    ['1.234,56', 123456], ['1234,56', 123456], ['1234.56', 123456], ['R$ 50', 5000], ['0,5', 50],
    ['1.234', 123400], ['12', 1200], ['  7,10 ', 710],
  ])('"%s" → %i centavos', (t, c) => expect(lerReais(t)).toBe(c));
  it.each(['', 'abc', '0', '-5', '1,2,3', '12,345', '1e5'])('"%s" é recusado', (t) => expect(lerReais(t)).toBeUndefined());
});

describe('Lista de contas', () => {
  const p = projetoExemplo();
  it('"A pagar" não mostra pagas e vem em ordem de vencimento', () => {
    const l = listarContas(p, hoje, 'apagar');
    expect(l.every((t) => !t.pagamento)).toBe(true);
    const v = l.map((t) => t.vencimento ?? '9999');
    expect(v).toEqual([...v].sort());
  });
  it('"Pagas" vem da mais recente para a mais antiga', () => {
    const l = listarContas(p, hoje, 'pagas');
    expect(l.length).toBeGreaterThan(0);
    const d = l.map((t) => t.pagamento!.data);
    expect(d).toEqual([...d].sort().reverse());
  });
  it('busca ignora acentos e maiúsculas', () => {
    expect(listarContas(p, hoje, 'todas', 'LOJA FICTICIA').every((t) => t.fornecedor === 'Loja Fictícia')).toBe(true);
    expect(listarContas(p, hoje, 'todas', 'xyz')).toEqual([]);
  });
  it('a tela agrupa atrasadas e mostra o total', () => {
    const html = telaContas(p, hoje, 'apagar', '').html;
    expect(html).toContain('Atrasadas');
    expect(html).toMatch(/\d+ contas · R\$/);
  });
});

describe('Painel de pagar', () => {
  it('conta "a definir" não traz origem marcada (obriga a escolher)', () => {
    const p = projetoExemplo();
    const t = titulosDoProjeto(p, hoje).find((x) => x.chave === 'b#1')!;
    const html = painelConta(p, t, hoje).html;
    expect(html).toContain('Confirmar pagamento');
    expect(html).not.toMatch(/value="[^"]*" checked><span>Recursos Próprios/);
    expect(html).toContain('Excluir lançamento');
  });
  it('conta paga mostra "Desfazer"; TAO/juros pedem o valor cobrado e não podem ser excluídas', () => {
    const p = pagarTitulo(projetoExemplo(), 'b#1', { data: hoje, banco: 'Banco A', origem: 'Recursos Próprios' });
    const pago = titulosDoProjeto(p, hoje).find((x) => x.chave === 'b#1')!;
    expect(painelConta(p, pago, hoje).html).toContain('Desfazer pagamento');
    const juros = titulosDoProjeto(p, hoje).find((x) => x.automatico === 'juros' && !x.pagamento)!;
    const html = painelConta(p, juros, hoje).html;
    expect(html).toContain('Valor cobrado');
    expect(html).not.toContain('Excluir lançamento');
  });
});

describe('Novo gasto', () => {
  it('repete categoria, etapa e forma do último lançamento (se ainda existirem na lista); começa "a definir"', () => {
    const r = rascunhoInicial(projetoExemplo(), hoje);
    expect(r).toMatchObject({ categoria: 'Materiais', etapa: 'Pré-obra', forma: 'Pix', origem: 'A definir', vencimento: hoje, parcelas: 1 });
  });
  it('prévia das parcelas', () => {
    expect(textoParcelas(1_000_00, 1)).toBe('À vista: R$ 1.000,00');
    expect(textoParcelas(1_000_00, 4)).toBe('4x de R$ 250,00');
    expect(textoParcelas(1_000_00, 3)).toBe('3x de R$ 333,33 (última R$ 333,34)');
    expect(textoParcelas(0, 3)).toBe('');
  });
  it('lista de fornecedores sem repetição e em ordem', () => {
    expect(fornecedoresConhecidos(projetoExemplo())).toEqual(['Fornecedor Sem Lista', 'Loja Fictícia', 'Pedreiro Exemplo']);
  });
  it('mostra aviso de duplicidade com botão "Salvar mesmo assim"', () => {
    const p = projetoExemplo();
    const html = telaNovo(p, rascunhoInicial(p, hoje), { duplicados: [p.lancamentos[0]!] }).html;
    expect(html).toContain('Parece que você já lançou este gasto');
    expect(html).toContain('Salvar mesmo assim');
  });
});
