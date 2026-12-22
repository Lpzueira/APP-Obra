/** Aba CAIXA: medição, crédito, desfazer, data prevista, checklist e tela (dados inventados). */
import {
  registrarMedicao, registrarCredito, desfazerEtapa, alterarDataPrevista, percentualDaEtapaPeloAcumulado,
  checklistDaEtapa, marcarItemChecklist, adicionarItemChecklist, removerItemChecklist, CHECKLIST_PADRAO,
  calcularResumo, liberacoes, avancoMedido, ErroOperacao, titulosDoProjeto, ORIGENS,
} from '../src/dominio';
import { lerPercentual } from '../src/app/formulario';
import { montarCaixa } from '../src/app/painel-caixa';
import { telaCaixa, painelEtapa } from '../src/app/telas-caixa';
import { projetoExemplo } from './exemplo';

const hoje = '2030-02-05';
// exemplo: total a liberar 100.000,00; etapa 1 medida 42% e liberada; etapas 2 (40%) e 3 (20%) previstas

describe('Medição (PLS)', () => {
  it('o % digitado é o ACUMULADO da PLS; o app guarda só o que a etapa acrescentou', () => {
    const p0 = projetoExemplo();
    expect(percentualDaEtapaPeloAcumulado(p0, 2, 0.8)).toBeCloseTo(0.38, 10);
    const p = registrarMedicao(p0, 2, { data: '2030-02-04', acumulado: 0.8 });
    const e2 = p.caixa.etapas.find((e) => e.numero === 2)!;
    expect(e2.percentualMedido).toBeCloseTo(0.38, 10);
    expect(e2.dataLevantamento).toBe('2030-02-04');
    expect(avancoMedido(p.caixa)).toBeCloseTo(0.8, 10);
    // liberação calculada pelo medido; a última etapa absorve o restante
    const libs = liberacoes(p.caixa, hoje);
    expect(libs[1]!.bruto).toBe(38_000_00);
    expect(libs[1]!.status).toBe('Medido – aguardando crédito');
    expect(libs[2]!.bruto).toBe(20_000_00);
    expect(p0.caixa.etapas[1]!.percentualMedido).toBeUndefined(); // original intacto
  });

  it('recusa acumulado menor ou igual ao já medido, acima de 100% e fora de ordem', () => {
    const p = projetoExemplo();
    expect(() => registrarMedicao(p, 2, { data: hoje, acumulado: 0.42 })).toThrow(/maior que o já medido \(42%\)/);
    expect(() => registrarMedicao(p, 2, { data: hoje, acumulado: 1.2 })).toThrow(/entre 0% e 100%/);
    expect(() => registrarMedicao(p, 3, { data: hoje, acumulado: 0.9 })).toThrow(/etapas anteriores/);
    expect(() => registrarMedicao(p, 2, { data: '2030-13-01', acumulado: 0.8 })).toThrow(/data/);
  });

  it('pode corrigir a medição da mesma etapa', () => {
    const p = registrarMedicao(registrarMedicao(projetoExemplo(), 2, { data: hoje, acumulado: 0.8 }), 2, { data: hoje, acumulado: 0.75 });
    expect(p.caixa.etapas[1]!.percentualMedido).toBeCloseTo(0.33, 10);
  });
});

describe('Crédito e desfazer', () => {
  const medido = () => registrarMedicao(projetoExemplo(), 2, { data: '2030-02-04', acumulado: 0.8 });

  it('crédito: a liberação entra e a TAO é descontada no mesmo dia (sobra o líquido)', () => {
    const p0 = medido();
    const p = registrarCredito(p0, 2, { data: '2030-02-05' });
    const tao = liberacoes(p.caixa, hoje)[1]!.tao;
    expect(tao).toBe(570_00); // 1,5% de 38.000
    expect(calcularResumo(p, hoje).saldoAtual - calcularResumo(p0, hoje).saldoAtual).toBe(38_000_00 - tao);
    expect(liberacoes(p.caixa, hoje)[1]!.status).toBe('Liberado');
    const t = titulosDoProjeto(p, hoje).find((x) => x.chave === 'tao:2')!;
    expect([t.pagamento?.data, t.vencimento, t.descontadaNaLiberacao, t.origem]).toEqual(['2030-02-05', '2030-02-05', true, ORIGENS.parcelaCaixa]);
    const real = registrarCredito(p0, 2, { data: '2030-02-05', valorRecebido: 37_900_00 });
    expect(calcularResumo(real, hoje).saldoAtual - calcularResumo(p0, hoje).saldoAtual).toBe(37_900_00 - tao);
    // desfazer o crédito volta a TAO para "prevista"
    const volta = desfazerEtapa(p, 2);
    expect(titulosDoProjeto(volta, hoje).find((x) => x.chave === 'tao:2')!.pagamento).toBeUndefined();
  });

  it('regra antiga (planilha 2.11): TAO no dia 10 do mês seguinte, sem pagamento automático', () => {
    const p = registrarCredito(medido(), 2, { data: '2030-02-05' });
    p.caixa.taoNoDiaDaLiberacao = false;
    const t = titulosDoProjeto(p, hoje).find((x) => x.chave === 'tao:2')!;
    expect([t.pagamento, t.vencimento]).toEqual([undefined, '2030-03-10']);
  });

  it('crédito exige medição antes e valor válido', () => {
    expect(() => registrarCredito(projetoExemplo(), 2, { data: hoje })).toThrow(/medição/);
    expect(() => registrarCredito(medido(), 2, { data: hoje, valorRecebido: 0 })).toThrow(/inválido/);
  });

  it('desfazer: primeiro o crédito, depois a medição; respeita a ordem das etapas', () => {
    const p = registrarCredito(medido(), 2, { data: hoje, valorRecebido: 1 });
    const semCredito = desfazerEtapa(p, 2);
    expect(semCredito.caixa.etapas[1]!.dataLiberacao).toBeUndefined();
    expect(semCredito.caixa.etapas[1]!.valorRecebidoReal).toBeUndefined();
    expect(semCredito.caixa.etapas[1]!.percentualMedido).toBeDefined();
    const semMedicao = desfazerEtapa(semCredito, 2);
    expect(semMedicao.caixa.etapas[1]!.percentualMedido).toBeUndefined();
    expect(() => desfazerEtapa(semMedicao, 2)).toThrow(ErroOperacao);
    // não dá para desfazer a medição da etapa 1 se a etapa 2 já foi medida
    const e1SemCredito = desfazerEtapa(medido(), 1);
    expect(() => desfazerEtapa(e1SemCredito, 1)).toThrow(/etapa posterior/);
  });

  it('data prevista pode mudar', () => {
    expect(alterarDataPrevista(projetoExemplo(), 3, '2030-04-20').caixa.etapas[2]!.mesReferencia).toBe('2030-04-20');
    expect(() => alterarDataPrevista(projetoExemplo(), 9, '2030-04-20')).toThrow(/não encontrada/);
  });
});

describe('Checklist da vistoria', () => {
  it('começa com a lista padrão; marcar, adicionar e remover', () => {
    const p0 = projetoExemplo();
    expect(checklistDaEtapa(p0, 2).map((i) => i.texto)).toEqual(CHECKLIST_PADRAO);
    let p = marcarItemChecklist(p0, 2, 1, true);
    expect(checklistDaEtapa(p, 2)[1]!.feito).toBe(true);
    p = adicionarItemChecklist(p, 2, '  Laje concluída ');
    expect(checklistDaEtapa(p, 2).at(-1)).toEqual({ texto: 'Laje concluída', feito: false });
    p = removerItemChecklist(p, 2, 0);
    expect(checklistDaEtapa(p, 2)).toHaveLength(CHECKLIST_PADRAO.length);
    expect(checklistDaEtapa(p, 3).every((i) => !i.feito)).toBe(true); // cada etapa tem a sua
    expect(() => adicionarItemChecklist(p, 2, '  ')).toThrow(/Escreva/);
    expect(() => marcarItemChecklist(p, 2, 99, true)).toThrow(/não encontrado/);
  });
});

describe('Tela CAIXA', () => {
  it('etapas com situação certa e a próxima com checklist', () => {
    const c = montarCaixa(projetoExemplo(), hoje);
    expect(c.etapas.map((e) => e.situacao)).toEqual(['liberada', 'proxima', 'futura']);
    expect(c.proxima?.numero).toBe(2);
    expect(c.checklist).toHaveLength(CHECKLIST_PADRAO.length);
    expect(c.recebido).toBe(42_000_00);
    expect(c.etapas[1]!.acumulado).toBeCloseTo(0.82, 10);
  });

  it('medição atrasada quando a data prevista passou', () => {
    expect(montarCaixa(projetoExemplo(), '2030-02-20').etapas[1]!.situacao).toBe('atrasada');
  });

  it('juros: estimados e reais aparecem por mês, em ordem', () => {
    const c = montarCaixa(projetoExemplo(), hoje);
    expect(c.juros.length).toBeGreaterThan(0);
    const meses = c.juros.map((j) => j.mes);
    expect(meses).toEqual([...meses].sort());
    expect(c.jurosTotal).toBe(c.juros.reduce((s, j) => s + j.valor, 0));
  });

  it('a tela e o painel da etapa montam sem estilos no HTML', () => {
    const p = projetoExemplo();
    const c = montarCaixa(p, hoje);
    expect(telaCaixa(c).html).not.toMatch(/style=/);
    const html = painelEtapa(p, c.etapas[1]!, undefined, 0.42, hoje).html;
    expect(html).toContain('Registrar medição');
    expect(painelEtapa(p, c.etapas[2]!, 'Etapa 2', 0.42, hoje).html).toContain('Registre antes a medição da Etapa 2');
  });
});

describe('% digitado', () => {
  it.each([['35,2', 0.352], ['35.2%', 0.352], ['100', 1], ['12,34', 0.1234]])('"%s"', (t, v) => expect(lerPercentual(t)).toBeCloseTo(v, 10));
  it.each(['', 'abc', '101', '-3'])('"%s" é recusado', (t) => expect(lerPercentual(t)).toBeUndefined());
});
