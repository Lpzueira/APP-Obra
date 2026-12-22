/**
 * Ajudantes para montar HTML com segurança.
 * Todo texto vindo dos dados passa por `esc` (evita que um texto da planilha vire código na tela).
 */
export function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Template seguro: valores interpolados são escapados, exceto os marcados com `bruto()`. */
export class Bruto {
  constructor(readonly html: string) {}
}
export const bruto = (html: string) => new Bruto(html);

export function h(partes: TemplateStringsArray, ...valores: unknown[]): Bruto {
  let r = partes[0]!;
  valores.forEach((v, i) => {
    const s = Array.isArray(v)
      ? v.map((x) => (x instanceof Bruto ? x.html : esc(x))).join('')
      : v instanceof Bruto
        ? v.html
        : v === false || v === null || v === undefined
          ? ''
          : esc(v);
    r += s + partes[i + 1]!;
  });
  return new Bruto(r);
}

/**
 * Larguras das barras: a política de segurança da página proíbe estilos escritos no HTML,
 * então a largura vai num atributo `data-largura` e é aplicada aqui.
 */
export function aplicarLarguras(raiz: ParentNode): void {
  raiz.querySelectorAll<HTMLElement>('[data-largura]').forEach((el) => {
    const n = Math.max(0, Math.min(100, Number(el.dataset.largura) || 0));
    el.style.width = `${n}%`;
  });
  raiz.querySelectorAll<HTMLElement>('[data-esquerda]').forEach((el) => {
    const n = Math.max(0, Math.min(100, Number(el.dataset.esquerda) || 0));
    el.style.left = `${n}%`;
  });
}
