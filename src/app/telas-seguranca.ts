/** Telas de proteção: entrada com Face ID/senha, criar senha, backup e restauração. */
import { calcularResumo, formatarReais as reais, type Projeto } from '../dominio';
import { bruto, h, type Bruto } from './html';
import { CASA_SVG } from './casa';

const erroHtml = (erro?: string) =>
  erro ? h`<div class="alert a-problema" role="alert"><span class="e" aria-hidden="true">⛔</span><span>${erro}</span></div>` : '';

export const ACEITA_BACKUP = '.json,application/json';

/** Data e hora curtas, no fuso do aparelho: "17/12/2026". */
export function dataDoBackup(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** Dias desde o último backup (undefined = nunca). */
export function diasDesde(iso: string | undefined, agora = new Date()): number | undefined {
  if (!iso) return undefined;
  return Math.max(0, Math.floor((agora.getTime() - new Date(iso).getTime()) / 86_400_000));
}

/** Texto do lembrete de backup na tela inicial (ou nada, se o backup é recente). */
export function lembreteBackup(protegido: boolean, ultimo: string | undefined, agora = new Date()): string | undefined {
  if (!protegido) return 'Os dados ainda não têm senha. Toque em Mais → Segurança e backup.';
  const d = diasDesde(ultimo, agora);
  if (d === undefined) return 'Você ainda não fez nenhum backup. Toque em Mais → Fazer backup.';
  if (d >= 7) return `Seu último backup foi há ${d} dias. Toque em Mais → Fazer backup.`;
  return undefined;
}

export function telaBloqueio(comFaceId: boolean, erro?: string, mostrarSenha = !comFaceId, recuperar = false): Bruto {
  return h`<div class="bloqueio">
    <div class="casa">${bruto(CASA_SVG)}</div>
    <h1>Obra</h1>
    <p class="sub slogan">Sua construção na palma da mão.</p>
    ${erroHtml(erro)}
    ${comFaceId ? h`<button class="btn" data-acao="desbloquear-faceid">Entrar com Face ID</button>` : ''}
    ${
      mostrarSenha
        ? h`<form id="form-entrar" class="form-bloqueio">
        <label class="field"><span>Senha do app</span><input type="password" name="senha" autocomplete="current-password" required></label>
        <button class="btn ${comFaceId ? 'sec' : ''}" type="submit">Entrar com a senha</button>
      </form>`
        : h`<button class="btn sec" data-acao="usar-senha">Usar a senha</button>`
    }
    <details class="ajuda" ${recuperar ? bruto('open') : ''}><summary>Esqueci a senha</summary>
      ${
        comFaceId
          ? h`<p class="note">Entre com o Face ID e crie uma senha nova. Seus dados continuam os mesmos.</p>
      <button class="btn" data-acao="recuperar-senha">Entrar com Face ID e criar senha nova</button>`
          : ''
      }
      <p class="note">Sem a senha e sem o Face ID, ninguém consegue abrir estes dados — nem nós. Se você tem uma cópia da planilha exportada, dá para apagar o app, instalar de novo e importar a planilha.</p>
    </details>
    <p class="sub protegido">🔒 Os dados estão protegidos.</p>
  </div>`;
}

export function telaCriarSenha(erro?: string, podePular = true): Bruto {
  return h`<header class="title"><h1>Proteger os dados</h1></header>
  <section class="card">
    <p class="texto">Crie uma senha para o app Obra. Os dados ficam <b>cifrados</b> no iPhone e o backup só abre com ela.</p>
    <div class="alert a-atencao"><span class="e" aria-hidden="true">⚠️</span><span><b>Anote a senha num lugar seguro.</b> Se esquecer a senha e perder o Face ID, os dados não podem ser recuperados.</span></div>
    ${erroHtml(erro)}
  </section>
  <form id="form-criar-senha">
    <label class="field"><span>Senha (mínimo 8 caracteres, com 1 letra maiúscula)</span><input type="password" name="senha" autocomplete="new-password" minlength="8" required></label>
    <label class="field"><span>Repita a senha</span><input type="password" name="confirmacao" autocomplete="new-password" minlength="8" required></label>
    <button class="btn" type="submit">Criar senha</button>
  </form>
  ${podePular ? h`<button class="btn sec espaco" data-acao="inicio">Agora não</button>` : ''}`;
}

export function telaRedefinirSenha(erro?: string): Bruto {
  return h`<header class="title"><h1>Criar senha nova</h1></header>
  <section class="card">
    <p class="texto">Você entrou com o Face ID. Crie a senha nova do app.</p>
    ${erroHtml(erro)}
  </section>
  <form id="form-redefinir-senha">
    <label class="field"><span>Nova senha (mínimo 8 caracteres, com 1 letra maiúscula)</span><input type="password" name="senha" autocomplete="new-password" minlength="8" required></label>
    <label class="field"><span>Repita a nova senha</span><input type="password" name="confirmacao" autocomplete="new-password" minlength="8" required></label>
    <button class="btn" type="submit">Salvar senha nova</button>
  </form>
  <p class="note centro">Backups antigos continuam abrindo com a senha antiga. Faça um backup novo depois.</p>
  <button class="btn sec espaco" data-acao="inicio">Agora não</button>`;
}

export function telaOfertaFaceId(erro?: string): Bruto {
  return h`<header class="title"><h1>Face ID</h1></header>
  <section class="card">
    <p class="texto">Quer entrar no app com o rosto? O Face ID passa a ser a chave que abre os dados. A senha continua valendo como reserva.</p>
    ${erroHtml(erro)}
    <button class="btn" data-acao="ligar-faceid">Ligar Face ID</button>
    <button class="btn sec espaco" data-acao="inicio">Agora não</button>
  </section>`;
}

export function telaTrocarSenha(erro?: string): Bruto {
  return h`<header class="title"><h1>Trocar senha</h1></header>
  ${erro ? h`<section class="card">${erroHtml(erro)}</section>` : ''}
  <form id="form-trocar-senha">
    <label class="field"><span>Senha atual</span><input type="password" name="atual" autocomplete="current-password" required></label>
    <label class="field"><span>Nova senha (mínimo 8 caracteres, com 1 letra maiúscula)</span><input type="password" name="senha" autocomplete="new-password" minlength="8" required></label>
    <label class="field"><span>Repita a nova senha</span><input type="password" name="confirmacao" autocomplete="new-password" minlength="8" required></label>
    <button class="btn" type="submit">Trocar senha</button>
  </form>
  <p class="note centro">Backups antigos continuam abrindo com a senha antiga.</p>
  <button class="btn sec espaco" data-acao="mais">Cancelar</button>`;
}

export interface InfoSeguranca {
  protegido: boolean;
  faceIdLigado: boolean;
  faceIdPossivel: boolean;
  ultimoBackupEm?: string;
}

export function cartaoSeguranca(i: InfoSeguranca, agora = new Date()): Bruto {
  if (!i.protegido) {
    return h`<section class="card">
      <h2>Segurança e backup</h2>
      <div class="alert a-atencao"><span class="e" aria-hidden="true">⚠️</span><span>Os dados ainda não têm senha.</span></div>
      <button class="btn espaco" data-acao="proteger">Criar senha</button>
      ${campoRestaurar()}
    </section>`;
  }
  const d = diasDesde(i.ultimoBackupEm, agora);
  const ultimo = d === undefined ? 'nunca' : `${dataDoBackup(i.ultimoBackupEm!)} (${d === 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`})`;
  return h`<section class="card">
    <h2>Segurança e backup</h2>
    <p class="texto">Último backup: <b>${ultimo}</b></p>
    <button class="btn" data-acao="backup">Fazer backup agora</button>
    <p class="note">O arquivo sai cifrado e só abre com a sua senha. Guarde no iCloud Drive ou em outro lugar fora do iPhone.</p>
    ${campoRestaurar()}
    ${
      i.faceIdLigado
        ? h`<button class="btn sec espaco" data-acao="desligar-faceid">Desligar Face ID</button>`
        : i.faceIdPossivel
          ? h`<button class="btn sec espaco" data-acao="oferecer-faceid">Ligar Face ID</button>`
          : ''
    }
    <button class="btn sec espaco" data-acao="trocar-senha">Trocar senha</button>
  </section>`;
}

function campoRestaurar(): Bruto {
  return h`<label class="btn sec espaco" for="arquivo-backup">Restaurar um backup</label>
    <input id="arquivo-backup" type="file" accept="${ACEITA_BACKUP}" class="oculto">`;
}

export function telaSenhaDoBackup(criadoEm: string, erro?: string): Bruto {
  return h`<header class="title"><h1>Restaurar backup</h1></header>
  <section class="card">
    <p class="texto">Backup de <b>${dataDoBackup(criadoEm)}</b>. Digite a senha que o app tinha quando o backup foi feito.</p>
    ${erroHtml(erro)}
  </section>
  <form id="form-restaurar">
    <label class="field"><span>Senha do backup</span><input type="password" name="senha" autocomplete="current-password" required></label>
    <button class="btn" type="submit">Abrir backup</button>
  </form>
  <button class="btn sec espaco" data-acao="cancelar-restauracao">Cancelar</button>`;
}

export function telaConfirmarRestauracao(p: Projeto, criadoEm: string, hoje: string, substitui: boolean): Bruto {
  const r = calcularResumo(p, hoje);
  return h`<header class="title"><h1>Restaurar backup</h1></header>
  <section class="card">
    <div class="row"><h2>Backup de ${dataDoBackup(criadoEm)}</h2><span class="pill p-ok">✓ Senha certa</span></div>
    <ul class="lista">
      <li class="item"><div class="t"><b>Lançamentos</b></div><div class="v">${String(p.lancamentos.length)}</div></li>
      <li class="item"><div class="t"><b>Total já pago</b></div><div class="v">${reais(r.pago)}</div></li>
      <li class="item"><div class="t"><b>A pagar</b></div><div class="v">${reais(r.aPagar)}</div></li>
      <li class="item"><div class="t"><b>Saldo atual</b></div><div class="v">${reais(r.saldoAtual)}</div></li>
    </ul>
    ${
      substitui
        ? h`<div class="alert a-atencao"><span class="e" aria-hidden="true">⚠️</span><span>Isto <b>substitui</b> todos os dados que estão no app agora. A senha passa a ser a deste backup.</span></div>`
        : ''
    }
    <button class="btn espaco" data-acao="confirmar-restauracao">${substitui ? 'Substituir pelos dados do backup' : 'Restaurar'}</button>
    <button class="btn sec espaco" data-acao="cancelar-restauracao">Cancelar</button>
  </section>`;
}

