/**
 * Guarda os dados SÓ neste aparelho, no banco do próprio navegador (IndexedDB).
 * Nada é enviado para a internet.
 *
 * O projeto inteiro é gravado como um único registro: a obra tem poucas centenas de
 * lançamentos, então ler e gravar tudo de uma vez é simples, rápido e evita dados pela metade.
 */
import type { Projeto } from '../dominio';
import type { ChavePelaSenha, Cifrado } from './cofre';
import type { RegistroFaceId } from './faceid';

const BANCO = 'app-obra';
const TABELA = 'dados';
const CHAVE = 'projeto';
const CHAVE_COFRE = 'cofre';

/** Registro dos dados. Sem proteção: `projeto` em claro. Com proteção: `cifrado`. */
interface Registro {
  versao: number;
  salvoEm: string;
  projeto?: Projeto;
  cifrado?: Cifrado;
}

/** Como a chave dos dados está guardada (sempre trancada). */
export interface Cofre {
  versao: 1;
  senha: ChavePelaSenha;
  faceId?: RegistroFaceId & { chave: Cifrado };
  ultimoBackupEm?: string;
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(TABELA);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error ?? new Error('Não consegui abrir o armazenamento do aparelho.'));
  });
}

/** Uma transação: ou grava tudo, ou nada. */
async function transacao<T>(modo: IDBTransactionMode, f: (t: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await abrir();
  try {
    return await new Promise<T | undefined>((ok, erro) => {
      const tx = db.transaction(TABELA, modo);
      const req = f(tx.objectStore(TABELA));
      tx.oncomplete = () => ok(req ? req.result : undefined);
      tx.onerror = () => erro(tx.error ?? new Error('Falha ao gravar no aparelho.'));
      tx.onabort = () => erro(tx.error ?? new Error('Gravação cancelada.'));
    });
  } finally {
    db.close();
  }
}

const persistir = () => navigator.storage?.persist?.().catch(() => false);

export interface EstadoGuardado {
  cofre?: Cofre;
  /** Só quando o app ainda não tem proteção. */
  projetoAberto?: Projeto;
  /** Dados cifrados (precisam da chave). */
  cifrado?: Cifrado;
}

export async function carregarEstado(): Promise<EstadoGuardado> {
  const [cofre, reg] = await Promise.all([
    transacao<Cofre | undefined>('readonly', (t) => t.get(CHAVE_COFRE)),
    transacao<Registro | undefined>('readonly', (t) => t.get(CHAVE)),
  ]);
  const e: EstadoGuardado = {};
  if (cofre) e.cofre = cofre;
  if (reg?.cifrado) e.cifrado = reg.cifrado;
  else if (reg?.projeto) e.projetoAberto = reg.projeto;
  return e;
}

/** Grava os dados sem proteção (antes de criar a senha). */
export async function salvarProjetoAberto(projeto: Projeto): Promise<void> {
  const r: Registro = { versao: 1, salvoEm: new Date().toISOString(), projeto };
  await transacao('readwrite', (t) => t.put(r, CHAVE));
  await persistir();
}

/** Grava os dados cifrados e, se vier, o cofre — na MESMA transação. */
export async function salvarCifrado(cifrado: Cifrado, cofre?: Cofre): Promise<void> {
  const r: Registro = { versao: 2, salvoEm: new Date().toISOString(), cifrado };
  await transacao('readwrite', (t) => {
    if (cofre) t.put(cofre, CHAVE_COFRE);
    t.put(r, CHAVE);
  });
  await persistir();
}

export async function salvarCofre(cofre: Cofre): Promise<void> {
  await transacao('readwrite', (t) => t.put(cofre, CHAVE_COFRE));
}
