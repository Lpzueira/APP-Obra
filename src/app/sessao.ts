/**
 * Sessão: guarda na memória a chave dos dados enquanto o app está aberto e desbloqueado,
 * e faz as operações de proteção (senha, Face ID, backup). A chave nunca é gravada aberta.
 */
import type { Projeto } from '../dominio';
import {
  carregarEstado, salvarCifrado, salvarCofre, salvarProjetoAberto, type Cofre, type EstadoGuardado,
} from './armazenamento';
import {
  ErroCofre, abrirBackup, chaveDoFaceId, cifrarProjeto, criarBackup, decifrarProjeto, destrancarChave,
  destrancarPelaSenha, lerArquivoBackup, novaChaveDosDados, trancarChave, trancarPelaSenha, type ArquivoBackup,
} from './cofre';
import { lerSegredo, registrarFaceId } from './faceid';

let chave: CryptoKey | undefined;
/** Como os dados foram abertos nesta sessão (para permitir criar senha nova pelo Face ID). */
let abertoPor: 'senha' | 'faceid' | undefined;
let estado: EstadoGuardado = {};

export const protegido = () => !!estado.cofre;
export const temFaceId = () => !!estado.cofre?.faceId;
export const ultimoBackupEm = () => estado.cofre?.ultimoBackupEm;
export const bloqueado = () => protegido() && !chave;

/** Lê o que está no aparelho. Devolve o projeto se ele não estiver trancado. */
export async function iniciarSessao(): Promise<Projeto | undefined> {
  chave = undefined;
  estado = await carregarEstado();
  return estado.cofre ? undefined : estado.projetoAberto;
}

export function bloquear(): void {
  chave = undefined;
  abertoPor = undefined;
}

async function abrirComChave(c: CryptoKey): Promise<Projeto> {
  if (!estado.cifrado) throw new ErroCofre('Os dados do app não foram encontrados.');
  const p = await decifrarProjeto(c, estado.cifrado);
  chave = c;
  return p;
}

export async function desbloquearComSenha(senha: string): Promise<Projeto> {
  if (!estado.cofre) throw new ErroCofre('O app não tem senha.');
  const p = await abrirComChave(await destrancarPelaSenha(estado.cofre.senha, senha));
  abertoPor = 'senha';
  return p;
}

export async function desbloquearComFaceId(sinal?: AbortSignal): Promise<Projeto> {
  const f = estado.cofre?.faceId;
  if (!f) throw new ErroCofre('O Face ID não está ligado.');
  const kek = await chaveDoFaceId(await lerSegredo(f, sinal));
  let c: CryptoKey;
  try {
    c = await destrancarChave(f.chave, kek);
  } catch {
    throw new ErroCofre('O Face ID não abriu os dados. Use a senha.');
  }
  const p = await abrirComChave(c);
  abertoPor = 'faceid';
  return p;
}

/** Grava o projeto (cifrado quando há senha). Só depois de gravar a tela muda. */
export async function gravarProjeto(p: Projeto): Promise<void> {
  if (!estado.cofre) {
    await salvarProjetoAberto(p);
    estado.projetoAberto = p;
    return;
  }
  if (!chave) throw new ErroCofre('O app está bloqueado.');
  const c = await cifrarProjeto(chave, p);
  await salvarCifrado(c);
  estado.cifrado = c;
}

/** Cria a senha: sorteia a chave dos dados, cifra o projeto e grava tudo junto. */
export async function criarSenha(p: Projeto, senha: string): Promise<void> {
  const nova = await novaChaveDosDados();
  const cofre: Cofre = { versao: 1, senha: await trancarPelaSenha(nova, senha) };
  const c = await cifrarProjeto(nova, p);
  await salvarCifrado(c, cofre);
  estado = { cofre, cifrado: c };
  chave = nova;
}

export async function trocarSenha(atual: string, nova: string): Promise<void> {
  if (!estado.cofre || !chave) throw new ErroCofre('O app está bloqueado.');
  await destrancarPelaSenha(estado.cofre.senha, atual); // confere a senha atual
  const cofre: Cofre = { ...estado.cofre, senha: await trancarPelaSenha(chave, nova) };
  await salvarCofre(cofre);
  estado.cofre = cofre;
}

/**
 * "Esqueci a senha": só depois de entrar com o Face ID. A chave dos dados é a mesma;
 * muda só a senha que a tranca. Backups antigos continuam abrindo com a senha antiga.
 */
export async function redefinirSenhaPeloFaceId(nova: string): Promise<void> {
  if (!estado.cofre || !chave || abertoPor !== 'faceid') throw new ErroCofre('Entre com o Face ID para criar uma senha nova.');
  const cofre: Cofre = { ...estado.cofre, senha: await trancarPelaSenha(chave, nova) };
  await salvarCofre(cofre);
  estado.cofre = cofre;
}

export async function ligarFaceId(): Promise<void> {
  if (!estado.cofre || !chave) throw new ErroCofre('Crie a senha antes de ligar o Face ID.');
  const { registro, segredo } = await registrarFaceId();
  const kek = await chaveDoFaceId(segredo);
  const trancada = await trancarChave(chave, kek);
  await destrancarChave(trancada, kek); // confere antes de gravar
  const cofre: Cofre = { ...estado.cofre, faceId: { ...registro, chave: trancada } };
  await salvarCofre(cofre);
  estado.cofre = cofre;
}

export async function desligarFaceId(): Promise<void> {
  if (!estado.cofre) return;
  const { faceId: _, ...resto } = estado.cofre;
  await salvarCofre(resto);
  estado.cofre = resto;
}

/** Gera o arquivo de backup (cifrado; abre só com a senha). */
export async function gerarBackup(p: Projeto, agora = new Date()): Promise<string> {
  if (!estado.cofre || !chave) throw new ErroCofre('Crie a senha antes de fazer backup.');
  return criarBackup(chave, estado.cofre.senha, p, agora);
}

export async function marcarBackupFeito(agora = new Date()): Promise<void> {
  if (!estado.cofre) return;
  const cofre: Cofre = { ...estado.cofre, ultimoBackupEm: agora.toISOString() };
  await salvarCofre(cofre);
  estado.cofre = cofre;
}

export { lerArquivoBackup };

/** Confere a senha do backup e devolve o conteúdo, sem gravar nada ainda. */
export async function abrirArquivoBackup(b: ArquivoBackup, senha: string) {
  return abrirBackup(b, senha);
}

/**
 * Substitui os dados do app pelos do backup. A senha passa a ser a do backup.
 * O Face ID precisa ser ligado de novo (a chave dos dados mudou).
 */
export async function restaurar(b: ArquivoBackup, aberto: { projeto: Projeto; chave: CryptoKey }): Promise<void> {
  const cofre: Cofre = { versao: 1, senha: b.chave, ultimoBackupEm: b.criadoEm };
  const c = await cifrarProjeto(aberto.chave, aberto.projeto);
  await salvarCifrado(c, cofre);
  estado = { cofre, cifrado: c };
  chave = aberto.chave;
}
