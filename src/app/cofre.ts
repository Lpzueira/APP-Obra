/**
 * Criptografia dos dados (só com o que já vem no iPhone: Web Crypto, sem biblioteca).
 *
 * Como funciona:
 *  - Os dados da obra são cifrados (AES-GCM 256) com uma "chave dos dados" sorteada uma vez.
 *  - Essa chave fica guardada TRANCADA de dois jeitos:
 *      1) pela sua senha (PBKDF2 com 600 mil rodadas → fica muito lento testar senhas no chute);
 *      2) pelo Face ID, quando o iPhone oferece a extensão "PRF" das chaves-senha (passkeys).
 *  - O backup leva os dados cifrados + a chave trancada pela senha. Para abrir um backup
 *    basta a senha; não precisa do Face ID nem deste iPhone.
 *
 * Sem a senha e sem o Face ID os dados não podem ser lidos — nem por nós. Por isso a senha
 * precisa ser anotada num lugar seguro.
 */
import type { Projeto } from '../dominio';

export const ITERACOES_PBKDF2 = 600_000;
const sutil = () => globalThis.crypto.subtle;

export class ErroCofre extends Error {}

/** Bloco cifrado: vetor inicial + conteúdo, em base64. */
export interface Cifrado {
  iv: string;
  ct: string;
}

/** A chave dos dados trancada pela senha. */
export interface ChavePelaSenha extends Cifrado {
  salt: string;
  iteracoes: number;
}

// ------------------------------------------------------------------ base64

export function paraBase64(b: ArrayBuffer | Uint8Array): string {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

export function deBase64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

export function aleatorio(n: number): Uint8Array<ArrayBuffer> {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

// ------------------------------------------------------------------ chaves

/** Sorteia a chave dos dados. Exportável só para poder ser trancada (e guardada trancada). */
export function novaChaveDosDados(): Promise<CryptoKey> {
  return sutil().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

async function chaveDaSenha(senha: string, salt: Uint8Array<ArrayBuffer>, iteracoes: number): Promise<CryptoKey> {
  const base = await sutil().importKey('raw', new TextEncoder().encode(senha.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return sutil().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iteracoes },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Chave derivada do segredo que o Face ID devolve (PRF). */
export async function chaveDoFaceId(segredoPrf: ArrayBuffer): Promise<CryptoKey> {
  const base = await sutil().importKey('raw', segredoPrf, 'HKDF', false, ['deriveKey']);
  return sutil().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode('APP OBRA chave dos dados') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

// ------------------------------------------------------------------ cifrar / decifrar

export async function cifrar(chave: CryptoKey, dados: Uint8Array<ArrayBuffer>): Promise<Cifrado> {
  const iv = aleatorio(12);
  const ct = await sutil().encrypt({ name: 'AES-GCM', iv }, chave, dados);
  return { iv: paraBase64(iv), ct: paraBase64(ct) };
}

export async function decifrar(chave: CryptoKey, c: Cifrado): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return new Uint8Array(await sutil().decrypt({ name: 'AES-GCM', iv: deBase64(c.iv) }, chave, deBase64(c.ct)));
  } catch {
    throw new ErroCofre('Não foi possível abrir: senha errada ou arquivo danificado.');
  }
}

/** Tranca a chave dos dados com outra chave (da senha ou do Face ID). */
export async function trancarChave(chaveDosDados: CryptoKey, com: CryptoKey): Promise<Cifrado> {
  return cifrar(com, new Uint8Array(await sutil().exportKey('raw', chaveDosDados)));
}

export async function destrancarChave(c: Cifrado, com: CryptoKey): Promise<CryptoKey> {
  const bruta = await decifrar(com, c);
  return sutil().importKey('raw', bruta, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
}

export function validarSenha(senha: string, confirmacao: string): string | undefined {
  if (senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (!/\p{Lu}/u.test(senha)) return 'A senha precisa ter pelo menos 1 letra maiúscula.';
  if (senha !== confirmacao) return 'As duas senhas não são iguais.';
  return undefined;
}

export async function trancarPelaSenha(chaveDosDados: CryptoKey, senha: string, iteracoes = ITERACOES_PBKDF2): Promise<ChavePelaSenha> {
  const salt = aleatorio(16);
  const c = await trancarChave(chaveDosDados, await chaveDaSenha(senha, salt, iteracoes));
  return { ...c, salt: paraBase64(salt), iteracoes };
}

export async function destrancarPelaSenha(t: ChavePelaSenha, senha: string): Promise<CryptoKey> {
  try {
    return await destrancarChave(t, await chaveDaSenha(senha, deBase64(t.salt), t.iteracoes));
  } catch {
    throw new ErroCofre('Senha incorreta.');
  }
}

// ------------------------------------------------------------------ projeto

export async function cifrarProjeto(chave: CryptoKey, p: Projeto): Promise<Cifrado> {
  return cifrar(chave, new TextEncoder().encode(JSON.stringify(p)));
}

export async function decifrarProjeto(chave: CryptoKey, c: Cifrado): Promise<Projeto> {
  const p = JSON.parse(new TextDecoder().decode(await decifrar(chave, c))) as unknown;
  return validarProjeto(p);
}

/** Conferência mínima de que o conteúdo é mesmo um projeto do APP OBRA. */
export function validarProjeto(p: unknown): Projeto {
  const x = p as Partial<Projeto> | null;
  const ok =
    !!x && typeof x === 'object' &&
    Array.isArray(x.lancamentos) && Array.isArray(x.entradas) && Array.isArray(x.categorias) &&
    !!x.caixa && Array.isArray(x.caixa.etapas) && typeof x.caixa.financiamentoObra === 'number';
  if (!ok) throw new ErroCofre('O conteúdo não é um projeto do APP OBRA.');
  return x as Projeto;
}

// ------------------------------------------------------------------ backup

export interface ArquivoBackup {
  app: 'APP OBRA';
  tipo: 'backup';
  versao: 1;
  criadoEm: string;
  /** A chave dos dados trancada pela senha (a mesma do app). */
  chave: ChavePelaSenha;
  dados: Cifrado;
}

/** Monta o backup sem pedir a senha: usa a chave já trancada pela senha. */
export async function criarBackup(chaveDosDados: CryptoKey, chavePelaSenha: ChavePelaSenha, p: Projeto, agora = new Date()): Promise<string> {
  const b: ArquivoBackup = {
    app: 'APP OBRA', tipo: 'backup', versao: 1, criadoEm: agora.toISOString(),
    chave: chavePelaSenha,
    dados: await cifrarProjeto(chaveDosDados, p),
  };
  return JSON.stringify(b);
}

export function lerArquivoBackup(texto: string): ArquivoBackup {
  let b: Partial<ArquivoBackup>;
  try {
    b = JSON.parse(texto) as Partial<ArquivoBackup>;
  } catch {
    throw new ErroCofre('Este arquivo não é um backup do APP OBRA.');
  }
  if (b?.app !== 'APP OBRA' || b.tipo !== 'backup' || !b.chave || !b.dados) throw new ErroCofre('Este arquivo não é um backup do APP OBRA.');
  if (b.versao !== 1) throw new ErroCofre('Este backup é de uma versão mais nova do app. Atualize o app e tente de novo.');
  return b as ArquivoBackup;
}

/** Abre um backup com a senha. Devolve o projeto e a chave dos dados (para continuar usando). */
export async function abrirBackup(b: ArquivoBackup, senha: string): Promise<{ projeto: Projeto; chave: CryptoKey }> {
  const chave = await destrancarPelaSenha(b.chave, senha);
  return { projeto: await decifrarProjeto(chave, b.dados), chave };
}
