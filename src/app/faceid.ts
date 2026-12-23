/**
 * Face ID com chave-senha (passkey / WebAuthn), sem servidor.
 *
 * Quando o iPhone oferece a extensão PRF (iOS 18 ou mais novo), o Face ID devolve um segredo
 * que só sai depois de reconhecer o seu rosto: é com ele que a chave dos dados é destrancada.
 * Sem PRF, o app não liga o Face ID (sobra a senha) — para não dar falsa sensação de proteção.
 */
import { aleatorio, deBase64, paraBase64 } from './cofre';

export class ErroFaceId extends Error {}

export interface RegistroFaceId {
  /** Identificador da chave-senha criada no iPhone. */
  credencial: string;
  /** Sal enviado ao PRF (fixo por chave-senha). */
  salPrf: string;
}

export async function faceIdDisponivel(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

function explicar(e: unknown): ErroFaceId {
  if (e instanceof ErroFaceId) return e;
  const nome = e instanceof DOMException ? e.name : '';
  if (nome === 'NotAllowedError') return new ErroFaceId('Face ID cancelado ou não reconhecido.');
  if (nome === 'InvalidStateError') return new ErroFaceId('Já existe uma chave do APP OBRA neste iPhone.');
  return new ErroFaceId('O Face ID não funcionou agora. Use a senha.');
}

function segredoPrf(c: PublicKeyCredential): ArrayBuffer | undefined {
  const r = c.getClientExtensionResults() as { prf?: { results?: { first?: BufferSource } } };
  const s = r.prf?.results?.first;
  if (!s) return undefined;
  return s instanceof ArrayBuffer ? s : (s.buffer.slice(s.byteOffset, s.byteOffset + s.byteLength) as ArrayBuffer);
}

/** Usa o Face ID e devolve o segredo PRF da chave-senha. */
export async function lerSegredo(reg: RegistroFaceId): Promise<ArrayBuffer> {
  let c: PublicKeyCredential;
  try {
    c = (await navigator.credentials.get({
      publicKey: {
        challenge: aleatorio(32),
        allowCredentials: [{ type: 'public-key', id: deBase64(reg.credencial) }],
        userVerification: 'required',
        timeout: 60_000,
        extensions: { prf: { eval: { first: deBase64(reg.salPrf) } } } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential;
  } catch (e) {
    throw explicar(e);
  }
  const s = segredoPrf(c);
  if (!s) throw new ErroFaceId('Este iPhone não devolveu a chave do Face ID. Use a senha.');
  return s;
}

/** Cria a chave-senha do app Obra (pede o Face ID) e já lê o segredo PRF. */
export async function registrarFaceId(): Promise<{ registro: RegistroFaceId; segredo: ArrayBuffer }> {
  const salPrf = aleatorio(32);
  let c: PublicKeyCredential;
  try {
    c = (await navigator.credentials.create({
      publicKey: {
        // Nome que o iPhone mostra na janela da chave-senha ("chave-senha de Obra").
        rp: { name: 'Obra' },
        user: { id: aleatorio(16), name: 'Obra', displayName: 'Obra' },
        challenge: aleatorio(32),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' },
        timeout: 60_000,
        extensions: { prf: { eval: { first: salPrf } } } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential;
  } catch (e) {
    throw explicar(e);
  }
  const ext = c.getClientExtensionResults() as { prf?: { enabled?: boolean } };
  const registro: RegistroFaceId = { credencial: paraBase64(c.rawId), salPrf: paraBase64(salPrf) };
  if (ext.prf?.enabled === false) {
    throw new ErroFaceId('Este iPhone não oferece o Face ID como chave dos dados. Atualize o iOS ou use a senha.');
  }
  // Alguns aparelhos já devolvem o segredo na criação; outros só numa leitura.
  const segredo = segredoPrf(c) ?? (await lerSegredo(registro));
  return { registro, segredo };
}
