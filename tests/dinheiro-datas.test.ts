import {
  dia10DoMesSeguinte,
  diferencaEmDias,
  dividirEmParcelas,
  formatarPercentual,
  formatarReais,
  mesesEntre,
  percentualDe,
  reaisParaCentavos,
  somarDias,
  somarMeses,
  dataValida,
  criarData,
} from '../src/dominio';

describe('dinheiro em centavos', () => {
  it('converte reais em centavos sem erro de arredondamento', () => {
    expect(reaisParaCentavos(1234.57)).toBe(123457);
    expect(reaisParaCentavos(0.1 + 0.2)).toBe(30);
    expect(reaisParaCentavos(1.005)).toBe(101); // como o ARRED do Excel
    expect(reaisParaCentavos(-1.005)).toBe(-101);
  });

  it('recusa valores inválidos', () => {
    expect(() => reaisParaCentavos(Number.NaN)).toThrow();
    expect(() => reaisParaCentavos(Infinity)).toThrow();
  });

  it('calcula percentual arredondado (TAO de 1,5%)', () => {
    expect(percentualDe(1_234_567, 0.015)).toBe(18_519); // 12.345,67 × 1,5% = 185,185 → 185,19
  });

  it('divide em parcelas e a última absorve a diferença', () => {
    expect(dividirEmParcelas(100_000, 12)).toEqual([...Array(11).fill(8_333), 8_337]);
    expect(dividirEmParcelas(123_457, 10)).toEqual([...Array(9).fill(12_346), 12_343]);
    expect(dividirEmParcelas(100, 3)).toEqual([33, 33, 34]);
    expect(dividirEmParcelas(500, 1)).toEqual([500]);
    expect(dividirEmParcelas(100_000, 12).reduce((a, b) => a + b, 0)).toBe(100_000);
  });

  it('recusa número de parcelas inválido', () => {
    expect(() => dividirEmParcelas(1000, 0)).toThrow();
    expect(() => dividirEmParcelas(1000, 1.5)).toThrow();
    expect(() => dividirEmParcelas(10.5, 2)).toThrow();
  });

  it('formata em reais e percentual no padrão brasileiro', () => {
    expect(formatarReais(1_234_567)).toBe('R$ 12.345,67');
    expect(formatarReais(-50)).toBe('-R$ 0,50');
    expect(formatarPercentual(0.1234, 2)).toBe('12,34%');
  });
});

describe('datas sem fuso horário', () => {
  it('valida datas', () => {
    expect(dataValida('2030-02-28')).toBe(true);
    expect(dataValida('2030-02-30')).toBe(false);
    expect(dataValida('30/01/2030')).toBe(false);
    expect(() => criarData(2030, 13, 1)).toThrow();
  });

  it('soma meses ajustando fim de mês e virada de ano', () => {
    expect(somarMeses('2030-01-31', 1)).toBe('2030-02-28');
    expect(somarMeses('2032-01-31', 1)).toBe('2032-02-29'); // bissexto
    expect(somarMeses('2030-11-10', 3)).toBe('2031-02-10');
    expect(somarMeses('2030-03-10', -3)).toBe('2029-12-10');
  });

  it('dia 10 do mês seguinte (cobrança da CAIXA)', () => {
    expect(dia10DoMesSeguinte('2030-12-17')).toBe('2031-01-10');
    expect(dia10DoMesSeguinte('2030-01-31')).toBe('2030-02-10');
  });

  it('soma dias, lista meses e calcula diferença', () => {
    expect(somarDias('2030-12-28', 7)).toBe('2031-01-04');
    expect(mesesEntre('2030-11', '2031-02')).toEqual(['2030-11', '2030-12', '2031-01', '2031-02']);
    expect(diferencaEmDias('2030-01-01', '2030-03-01')).toBe(59);
  });
});
