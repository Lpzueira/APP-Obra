/** Leitura de campos digitados pelo usuário (sem HTML; testável). */
import { reaisParaCentavos, type Centavos } from '../dominio';

/**
 * Converte o que foi digitado em centavos. Aceita "1.234,56", "1234,56", "1234.56", "R$ 50".
 * Devolve undefined se não for um valor válido maior que zero.
 */
export function lerReais(texto: string): Centavos | undefined {
  let s = texto.replace(/R\$|\s/gi, '');
  if (!s) return undefined;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // "1.234" = mil duzentos…
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return undefined;
  const c = reaisParaCentavos(Number(s));
  return c > 0 ? c : undefined;
}

/** Converte "35,2" ou "35,2%" em 0,352. Devolve undefined se não for um número entre 0 e 100. */
export function lerPercentual(texto: string): number | undefined {
  const s = texto.replace(/%|\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return undefined;
  const n = Number(s);
  return n >= 0 && n <= 100 ? Math.round(n * 1e6) / 1e8 : undefined;
}
