/**
 * Datas como texto "AAAA-MM-DD" (sem hora e sem fuso horário).
 *
 * Por quê: a obra só precisa do DIA. Guardar hora/fuso causa o erro clássico de
 * um vencimento "pular" para o dia anterior. Texto nesse formato também ordena
 * corretamente com uma simples comparação ("2026-12-10" < "2027-01-10").
 */
export type DataISO = string;
/** Mês no formato "AAAA-MM". */
export type MesISO = string;

const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

export function dataValida(d: unknown): d is DataISO {
  if (typeof d !== 'string') return false;
  const m = RE_DATA.exec(d);
  if (!m) return false;
  const [a, me, di] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(a, me - 1, di));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === me - 1 && dt.getUTCDate() === di;
}

function partes(d: DataISO): [number, number, number] {
  if (!dataValida(d)) throw new Error(`Data inválida: ${String(d)}`);
  return [Number(d.slice(0, 4)), Number(d.slice(5, 7)), Number(d.slice(8, 10))];
}

function montar(a: number, m: number, d: number): DataISO {
  return `${String(a).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function diasNoMes(a: number, m: number): number {
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

export function criarData(ano: number, mes: number, dia: number): DataISO {
  const d = montar(ano, mes, dia);
  if (!dataValida(d)) throw new Error(`Data inválida: ${d}`);
  return d;
}

export function somarDias(d: DataISO, dias: number): DataISO {
  const [a, m, di] = partes(d);
  const dt = new Date(Date.UTC(a, m - 1, di + dias));
  return montar(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Soma meses mantendo o dia; se o mês não tem o dia (31/02), usa o último dia. */
export function somarMeses(d: DataISO, meses: number): DataISO {
  const [a, m, di] = partes(d);
  const total = a * 12 + (m - 1) + meses;
  const na = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return montar(na, nm, Math.min(di, diasNoMes(na, nm)));
}

export function mesDe(d: DataISO): MesISO {
  partes(d);
  return d.slice(0, 7);
}

export function primeiroDiaDoMes(d: DataISO): DataISO {
  const [a, m] = partes(d);
  return montar(a, m, 1);
}

export function ultimoDiaDoMes(d: DataISO): DataISO {
  const [a, m] = partes(d);
  return montar(a, m, diasNoMes(a, m));
}

/** Dia 10 do mês seguinte — data em que a CAIXA cobra TAO e juros de obra. */
export function dia10DoMesSeguinte(d: DataISO): DataISO {
  const [a, m] = partes(d);
  const prox = somarMeses(montar(a, m, 1), 1);
  return prox.slice(0, 8) + '10';
}

/** "2026-12" → "2027-01" */
export function proximoMes(mes: MesISO): MesISO {
  return mesDe(somarMeses(`${mes}-01`, 1));
}

/** Lista de meses de `inicio` até `fim`, inclusive. */
export function mesesEntre(inicio: MesISO, fim: MesISO): MesISO[] {
  const r: MesISO[] = [];
  for (let m = inicio; m <= fim; m = proximoMes(m)) r.push(m);
  return r;
}

/** Diferença em dias (b − a). */
export function diferencaEmDias(a: DataISO, b: DataISO): number {
  const [a1, m1, d1] = partes(a);
  const [a2, m2, d2] = partes(b);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000);
}
