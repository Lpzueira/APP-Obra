/** Etapa 8: editar gasto, entradas de dinheiro e acerto de saldo (dados inventados). */
import {
  ErroOperacao, ORIGENS, acertarSaldo, adicionarEntrada, calcularResumo, diferencaDeSaldo, editarEntrada, editarLancamento,
  entradasOrdenadas, excluirEntrada, pagarTitulo, type CamposLancamento, type Projeto,
} from '../src/dominio';
import { exportarPlanilha } from '../src/exportacao/planilha';
import { importarPlanilha211 } from '../src/importacao/planilha211';
import { lerXlsx } from '../src/importacao/xlsx';
import { projetoExemplo } from './exemplo';

const HOJE = '2030-02-05';
const camposDe = (p: Projeto, id: string): CamposLancamento => {
  const l = p.lancamentos.find((x) => x.id === id)!;
  return { fornecedor: l.fornecedor, descricao: l.descricao, categoria: l.categoria, etapa: l.etapa, forma: l.forma, origem: l.origem, ...(l.emissao ? { emissao: l.emissao } : {}) };
};

describe('editar gasto', () => {
  it('corrige os dados gerais e o valor/vencimento de uma parcela, sem perder pagamentos', () => {
    const p = projetoExemplo();
    const novo = editarLancamento(p, 'c', { ...camposDe(p, 'c'), fornecedor: 'Loja Nova', categoria: 'Mão de Obra', observacoes: '  nota  ' }, { numero: 2, valor: 550_00, vencimento: '2030-02-20' });
    const l = novo.lancamentos.find((x) => x.id === 'c')!;
    expect(l.fornecedor).toBe('Loja Nova');
    expect(l.categoria).toBe('Mão de Obra');
    expect(l.observacoes).toBe('nota');
    expect(l.parcelas[1]).toEqual({ numero: 2, valor: 550_00, vencimento: '2030-02-20' });
    expect(l.parcelas[0]!.pagamento).toEqual(p.lancamentos.find((x) => x.id === 'c')!.parcelas[0]!.pagamento);
    expect(calcularResumo(novo, HOJE).aPagar - calcularResumo(p, HOJE).aPagar).toBe(50_00);
    expect(p.lancamentos.find((x) => x.id === 'c')!.fornecedor).toBe('Loja Fictícia'); // original intacto
  });

  it('corrigir o valor de uma parcela já paga atualiza o total pago', () => {
    const p = projetoExemplo();
    const novo = editarLancamento(p, 'a', camposDe(p, 'a'), { numero: 1, valor: 1_100_00, vencimento: '2030-01-05' });
    expect(calcularResumo(novo, HOJE).pago - calcularResumo(p, HOJE).pago).toBe(100_00);
  });

  it('recusa dados inválidos com mensagem clara e não muda nada', () => {
    const p = projetoExemplo();
    expect(() => editarLancamento(p, 'a', { ...camposDe(p, 'a'), fornecedor: '  ' })).toThrow('Informe o fornecedor.');
    expect(() => editarLancamento(p, 'a', camposDe(p, 'a'), { numero: 1, valor: 0 })).toThrow(/Valor inválido/);
    expect(() => editarLancamento(p, 'a', camposDe(p, 'a'), { numero: 9, valor: 1 })).toThrow('Parcela não encontrada.');
    expect(() => editarLancamento(p, 'x', camposDe(p, 'a'))).toThrow(ErroOperacao);
  });

  it('descrição vazia vira o nome do fornecedor; emissão e observação podem ser apagadas', () => {
    const p = projetoExemplo();
    p.lancamentos[0]!.observacoes = 'antiga';
    const { emissao: _, ...semEmissao } = camposDe(p, 'a');
    const l = editarLancamento(p, 'a', { ...semEmissao, descricao: '' }).lancamentos[0]!;
    expect(l.descricao).toBe('Loja Fictícia');
    expect(l.emissao).toBeUndefined();
    expect(l.observacoes).toBeUndefined();
  });
});

describe('entradas de dinheiro', () => {
  const dep = { data: '2030-02-01', descricao: 'Depósito do salário', origem: ORIGENS.proprio, valor: 5_000_00, recebida: true };

  it('registrar uma entrada recebida aumenta o saldo atual', () => {
    const p = projetoExemplo();
    const novo = adicionarEntrada(p, dep, 'E-teste');
    expect(calcularResumo(novo, HOJE).saldoAtual - calcularResumo(p, HOJE).saldoAtual).toBe(5_000_00);
    expect(novo.entradas.at(-1)).toEqual({ id: 'E-teste', ...dep });
  });

  it('entrada prevista não mexe no saldo atual, só no projetado', () => {
    const p = projetoExemplo();
    const novo = adicionarEntrada(p, { ...dep, recebida: false });
    expect(calcularResumo(novo, HOJE).saldoAtual).toBe(calcularResumo(p, HOJE).saldoAtual);
    expect(calcularResumo(novo, HOJE).saldoProjetado - calcularResumo(p, HOJE).saldoProjetado).toBe(5_000_00);
  });

  it('editar e excluir', () => {
    const p = adicionarEntrada(projetoExemplo(), dep, 'E-1');
    const ed = editarEntrada(p, 'E-1', { ...dep, valor: 4_000_00 });
    expect(ed.entradas.find((e) => e.id === 'E-1')!.valor).toBe(4_000_00);
    expect(excluirEntrada(ed, 'E-1').entradas.some((e) => e.id === 'E-1')).toBe(false);
    expect(() => excluirEntrada(ed, 'nao-existe')).toThrow(ErroOperacao);
  });

  it('validação', () => {
    const p = projetoExemplo();
    expect(() => adicionarEntrada(p, { ...dep, valor: 0 })).toThrow('Informe o valor.');
    expect(() => adicionarEntrada(p, { ...dep, descricao: ' ' })).toThrow(/Descreva/);
    expect(() => adicionarEntrada(p, { ...dep, data: '2030-02-30' })).toThrow(/data válida/);
    expect(() => adicionarEntrada(p, { ...dep, origem: ORIGENS.aDefinir })).toThrow(/de onde veio/);
  });

  it('lista da mais recente para a mais antiga', () => {
    expect(entradasOrdenadas(projetoExemplo()).map((e) => e.data)).toEqual(['2030-03-01', '2030-01-15']);
  });
});

describe('acertar saldo com o banco', () => {
  it('banco com mais dinheiro: lança a diferença e o saldo passa a bater', () => {
    const p = projetoExemplo();
    const antes = calcularResumo(p, HOJE).saldoAtual;
    const { projeto, diferenca } = acertarSaldo(p, antes + 123_45, HOJE, HOJE);
    expect(diferenca).toBe(123_45);
    expect(calcularResumo(projeto, HOJE).saldoAtual).toBe(antes + 123_45);
  });

  it('banco com menos dinheiro: ajuste negativo', () => {
    const p = projetoExemplo();
    const antes = calcularResumo(p, HOJE).saldoAtual;
    const { projeto, diferenca } = acertarSaldo(p, antes - 1_000_00, HOJE, HOJE);
    expect(diferenca).toBe(-1_000_00);
    expect(calcularResumo(projeto, HOJE).saldoAtual).toBe(antes - 1_000_00);
    expect(diferencaDeSaldo(projeto, antes - 1_000_00, HOJE)).toBe(0);
  });

  it('se já bate, avisa e não lança nada', () => {
    const p = projetoExemplo();
    expect(() => acertarSaldo(p, calcularResumo(p, HOJE).saldoAtual, HOJE, HOJE)).toThrow(/já é igual/);
  });

  it('o ajuste (até negativo) vai para o Excel e volta igual', async () => {
    const base = pagarTitulo(projetoExemplo(), 'b#1', { data: '2030-02-03', origem: ORIGENS.proprio, banco: 'Banco A' });
    const { projeto } = acertarSaldo(base, calcularResumo(base, HOJE).saldoAtual - 250_50, HOJE, HOJE);
    const { projeto: volta, relatorio } = importarPlanilha211(await lerXlsx(exportarPlanilha(projeto, HOJE)));
    expect(relatorio.tudoCerto).toBe(true);
    expect(calcularResumo(volta, HOJE).saldoAtual).toBe(calcularResumo(projeto, HOJE).saldoAtual);
  });
});
