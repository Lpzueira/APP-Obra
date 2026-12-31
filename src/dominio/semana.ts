/**
 * Mão de obra da semana: emissão na segunda, vencimento na sexta.
 * Se a sexta for feriado nacional, o vencimento recua para o dia útil anterior.
 * Feriados estaduais e municipais não entram: o dono ajusta a data na mão.
 */
import { criarData, somarDias, type DataISO } from './datas';

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** A categoria é de mão de obra? ("Mão de obra", "mao de obra", "Mão de Obra - pedreiro"…) */
export function ehMaoDeObra(categoria: string): boolean {
  return semAcento(categoria).includes('mao de obra');
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function pascoa(ano: number): DataISO {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return criarData(ano, mes, dia);
}

/** Feriados nacionais (lei federal) do ano, com o nome. */
export function feriadosNacionais(ano: number): Map<DataISO, string> {
  const f = new Map<DataISO, string>();
  const fixo = (mes: number, dia: number, nome: string) => f.set(criarData(ano, mes, dia), nome);
  fixo(1, 1, 'Ano-Novo');
  fixo(4, 21, 'Tiradentes');
  fixo(5, 1, 'Dia do Trabalho');
  fixo(9, 7, 'Independência');
  fixo(10, 12, 'Nossa Senhora Aparecida');
  fixo(11, 2, 'Finados');
  fixo(11, 15, 'Proclamação da República');
  if (ano >= 2024) fixo(11, 20, 'Consciência Negra');
  fixo(12, 25, 'Natal');
  f.set(somarDias(pascoa(ano), -2), 'Sexta-feira Santa');
  return f;
}

export function feriadoNacional(d: DataISO): string | undefined {
  return feriadosNacionais(Number(d.slice(0, 4))).get(d);
}

/** 0 = domingo … 6 = sábado. */
export function diaDaSemana(d: DataISO): number {
  return new Date(`${d}T12:00:00Z`).getUTCDay();
}

export interface SemanaDeTrabalho {
  segunda: DataISO;
  sexta: DataISO;
  /** A sexta, ou o dia útil anterior se a sexta (e a quinta…) for feriado nacional. */
  vencimento: DataISO;
  /** Feriados que tiraram o vencimento da sexta (nome e data). */
  feriados: { data: DataISO; nome: string }[];
}

/**
 * A semana da mão de obra. De segunda a sexta: a semana atual. No sábado e no domingo:
 * a semana que acabou de terminar. `semanasAtras` volta semanas inteiras.
 */
export function semanaDeTrabalho(hoje: DataISO, semanasAtras = 0): SemanaDeTrabalho {
  const dia = diaDaSemana(hoje);
  const segundaAtual = somarDias(hoje, dia === 0 ? -6 : 1 - dia);
  const segunda = somarDias(segundaAtual, -7 * semanasAtras);
  const sexta = somarDias(segunda, 4);
  const feriados: { data: DataISO; nome: string }[] = [];
  let vencimento = sexta;
  for (let nome = feriadoNacional(vencimento); nome && vencimento > segunda; nome = feriadoNacional(vencimento)) {
    feriados.push({ data: vencimento, nome });
    vencimento = somarDias(vencimento, -1);
  }
  return { segunda, sexta, vencimento, feriados };
}

const ddmm = (d: DataISO) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** "Semana 05/01 a 09/01" */
export function descricaoDaSemana(s: SemanaDeTrabalho): string {
  return `Semana ${ddmm(s.segunda)} a ${ddmm(s.sexta)}`;
}

export const DESCRICAO_SEMANA = /^Semana \d\d\/\d\d a \d\d\/\d\d$/;
