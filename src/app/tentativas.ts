/**
 * Freio contra quem tenta adivinhar a senha na tela de entrada.
 *
 * Regra combinada com o dono:
 * - 1º erro: só avisa;
 * - 2º erro: espera 30 segundos;
 * - 3º erro em diante: espera 1 minuto e oferece recuperar a senha (pelo Face ID).
 *
 * O app não tem servidor, então não manda e-mail. Em vez disso, guarda quando houve erros e,
 * na próxima entrada certa, mostra um alerta na tela inicial ("houve N tentativas erradas").
 * A contagem fica gravada no aparelho: fechar e abrir o app não zera a espera.
 */

export interface EstadoTentativas {
  /** Erros seguidos desde a última entrada certa. */
  erros: number;
  /** Momento (ms) até quando a senha não pode ser tentada. */
  esperarAte: number;
  /** Momento (ISO) do último erro. */
  ultimoErroEm?: string;
}

export const ESTADO_INICIAL: EstadoTentativas = { erros: 0, esperarAte: 0 };

/** Segundos de espera depois do erro número `n` (1, 2, 3…). */
export function esperaDepoisDoErro(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 30;
  return 60;
}

export function registrarErro(e: EstadoTentativas, agora: number): EstadoTentativas {
  const erros = e.erros + 1;
  return { erros, esperarAte: agora + esperaDepoisDoErro(erros) * 1000, ultimoErroEm: new Date(agora).toISOString() };
}

/** Segundos que ainda faltam esperar (0 = pode tentar). */
export function segundosParaEsperar(e: EstadoTentativas, agora: number): number {
  return Math.max(0, Math.ceil((e.esperarAte - agora) / 1000));
}

/** A partir do 3º erro o app oferece recuperar a senha. */
export const sugerirRecuperacao = (e: EstadoTentativas) => e.erros >= 3;

/** Mensagem da tela de bloqueio depois de um erro, ou durante a espera. */
export function mensagemDeErro(e: EstadoTentativas, agora: number): string {
  const s = segundosParaEsperar(e, agora);
  const espera = s > 0 ? ` Aguarde ${s} segundos para tentar de novo.` : '';
  return `Senha incorreta (${e.erros}ª tentativa).${espera}`;
}

/** Alerta para a tela inicial depois de entrar, se houve erros antes. */
export function alertaDeTentativas(e: EstadoTentativas): string | undefined {
  if (e.erros < 1 || !e.ultimoErroEm) return undefined;
  const d = new Date(e.ultimoErroEm);
  const p2 = (n: number) => String(n).padStart(2, '0');
  const quando = `${p2(d.getDate())}/${p2(d.getMonth() + 1)} às ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const n = e.erros;
  return `Antes desta entrada, houve ${n} tentativa${n > 1 ? 's' : ''} de senha errada (a última em ${quando}). ` +
    'Se não foi você, troque a senha em Mais → Segurança e backup.';
}

// ---------------------------------------------------------------- gravação no aparelho

const CHAVE = 'app-obra:tentativas';

export function lerTentativas(): EstadoTentativas {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Partial<EstadoTentativas> | null;
    if (v && typeof v.erros === 'number' && typeof v.esperarAte === 'number') {
      return { erros: v.erros, esperarAte: v.esperarAte, ultimoErroEm: typeof v.ultimoErroEm === 'string' ? v.ultimoErroEm : undefined };
    }
  } catch {
    /* valor estragado: começa do zero */
  }
  return { ...ESTADO_INICIAL };
}

export function gravarTentativas(e: EstadoTentativas): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(e));
  } catch {
    /* sem espaço ou modo privado: a espera vale só enquanto o app está aberto */
  }
}
