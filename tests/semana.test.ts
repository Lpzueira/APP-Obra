/** Mão de obra da semana: emissão na segunda, vencimento na sexta, feriados nacionais. */
import { describe, expect, it } from 'vitest';
import { descricaoDaSemana, ehMaoDeObra, feriadosNacionais, pascoa, semanaDeTrabalho } from '../src/dominio';
import { aplicarSemana, rascunhoInicial } from '../src/app/telas-novo';
import { projetoExemplo } from './exemplo';

describe('semana de trabalho', () => {
  it('de segunda a sexta usa a semana atual; no fim de semana, a que acabou', () => {
    expect(semanaDeTrabalho('2030-01-09')).toMatchObject({ segunda: '2030-01-07', sexta: '2030-01-11', vencimento: '2030-01-11' }); // quarta
    expect(semanaDeTrabalho('2030-01-07').segunda).toBe('2030-01-07'); // segunda
    expect(semanaDeTrabalho('2030-01-11').segunda).toBe('2030-01-07'); // sexta
    expect(semanaDeTrabalho('2030-01-12').segunda).toBe('2030-01-07'); // sábado
    expect(semanaDeTrabalho('2030-01-13').segunda).toBe('2030-01-07'); // domingo
    expect(semanaDeTrabalho('2030-01-09', 1)).toMatchObject({ segunda: '2029-12-31', sexta: '2030-01-04' });
  });
  it('sexta feriado nacional: vencimento na quinta (e recua mais se a quinta também for)', () => {
    const natal = semanaDeTrabalho('2026-12-22'); // 25/12/2026 é sexta
    expect(natal).toMatchObject({ segunda: '2026-12-21', sexta: '2026-12-25', vencimento: '2026-12-24' });
    expect(natal.feriados).toEqual([{ data: '2026-12-25', nome: 'Natal' }]);
    expect(semanaDeTrabalho('2027-03-24').vencimento).toBe('2027-03-25'); // Sexta-feira Santa 26/03/2027
    expect(semanaDeTrabalho('2027-01-01', 0).vencimento).toBe('2026-12-31'); // 01/01/2027 é sexta
  });
  it('Páscoa e feriados nacionais', () => {
    expect(pascoa(2026)).toBe('2026-04-05');
    expect(pascoa(2027)).toBe('2027-03-28');
    expect(feriadosNacionais(2027).get('2027-11-20')).toBe('Consciência Negra');
    expect(feriadosNacionais(2027).size).toBe(10);
  });
  it('reconhece a categoria e descreve a semana', () => {
    expect(ehMaoDeObra('Mão de Obra')).toBe(true);
    expect(ehMaoDeObra('mao de obra - pedreiro')).toBe(true);
    expect(ehMaoDeObra('Materiais')).toBe(false);
    expect(descricaoDaSemana(semanaDeTrabalho('2030-01-09'))).toBe('Semana 07/01 a 11/01');
  });
});

describe('formulário de novo gasto', () => {
  it('mão de obra preenche emissão, vencimento e descrição; não apaga descrição escrita', () => {
    const p = { ...projetoExemplo(), categorias: ['Mão de obra', 'Materiais'] };
    const base = { ...rascunhoInicial(p, '2030-01-09'), categoria: 'Mão de obra', descricao: '' };
    const r = aplicarSemana(base, '2030-01-09');
    expect(r).toMatchObject({ emissao: '2030-01-07', vencimento: '2030-01-11', descricao: 'Semana 07/01 a 11/01' });
    expect(aplicarSemana(r, '2030-01-09', 1).descricao).toBe('Semana 31/12 a 04/01');
    expect(aplicarSemana({ ...r, descricao: 'Pedreiro João' }, '2030-01-09').descricao).toBe('Pedreiro João');
  });
  it('outras categorias: emissão e vencimento hoje, como antes', () => {
    const p = { ...projetoExemplo(), categorias: ['Materiais', 'Mão de obra'], lancamentos: [] };
    expect(rascunhoInicial(p, '2030-01-09')).toMatchObject({ emissao: '2030-01-09', vencimento: '2030-01-09', descricao: '' });
  });
});
