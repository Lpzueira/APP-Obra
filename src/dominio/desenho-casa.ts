/**
 * Desenho da casa: um arquivo que o dono importa uma vez (fica só no iPhone, cifrado, e entra no backup).
 * O código público não tem nada da casa: só sabe "pintar" formas conforme a fase da obra.
 * Tudo o que vem do arquivo é conferido aqui, peça por peça, antes de ir para a tela.
 */
export type AnimacaoForma = 'base' | 'some' | 'de-baixo' | 'de-cima' | 'desce' | 'andamento' | 'luz' | 'proj';
export type ElementoForma = 'rect' | 'polygon' | 'path' | 'circle' | 'line' | 'ellipse';

export interface FormaCasa {
  /** Fase do Guia da obra em que a peça fica pronta (0 = fundação ... 12 = entrega). */
  f: number;
  anim: AnimacaoForma;
  el: ElementoForma;
  a: Record<string, string | number>;
}

export interface VistaCasa {
  nome: string;
  formas: FormaCasa[];
}

export interface DesenhoCasa {
  tipo: 'desenho-casa';
  versao: 1;
  /** Vista principal (fachada). */
  formas: FormaCasa[];
  /** Outros lados da casa (fundos, laterais, de cima), opcionais. */
  vistas?: VistaCasa[];
  /** Imagem do projeto pronta (data:image/jpeg;base64,...), opcional. */
  foto?: string;
}

export class ErroDesenho extends Error {}

export const TOTAL_FASES_CASA = 13;
const ANIMS: AnimacaoForma[] = ['base', 'some', 'de-baixo', 'de-cima', 'desce', 'andamento', 'luz', 'proj'];
const ELEMENTOS: ElementoForma[] = ['rect', 'polygon', 'path', 'circle', 'line', 'ellipse'];
/** Preenchimentos que o app desenha (padrões genéricos de tijolo, pedra etc.). */
export const PADROES_CASA = ['tij', 'pedra', 'textura', 'sol', 'portao', 'cone'];
const NUM = /^-?\d{1,5}(\.\d{1,3})?$/;
const COR = /^(#[0-9a-fA-F]{3,8}|none)$/;
const URL = new RegExp(`^url\\(#(${PADROES_CASA.join('|')})\\)$`);
const ATRIBUTOS: Record<string, (v: string) => boolean> = {
  x: (v) => NUM.test(v), y: (v) => NUM.test(v), width: (v) => NUM.test(v), height: (v) => NUM.test(v),
  rx: (v) => NUM.test(v), ry: (v) => NUM.test(v), cx: (v) => NUM.test(v), cy: (v) => NUM.test(v), r: (v) => NUM.test(v),
  x1: (v) => NUM.test(v), y1: (v) => NUM.test(v), x2: (v) => NUM.test(v), y2: (v) => NUM.test(v),
  'stroke-width': (v) => NUM.test(v), opacity: (v) => NUM.test(v),
  'stroke-dasharray': (v) => /^[\d\s.,]{1,40}$/.test(v),
  fill: (v) => COR.test(v) || URL.test(v), stroke: (v) => COR.test(v),
  points: (v) => /^[\d\s.,-]{1,2000}$/.test(v),
  d: (v) => /^[MmLlHhVvZzCcQqSsTt\d\s.,-]{1,4000}$/.test(v),
};
const FOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const LIMITE_FOTO = 3 * 1024 * 1024;
const LIMITE_FORMAS = 900;
const LIMITE_VISTAS = 6;
const NOME_VISTA = /^[\p{L}\d ]{1,20}$/u;

function validarFormas(brutas: unknown[]): FormaCasa[] {
  if (!brutas.length || brutas.length > LIMITE_FORMAS) throw new ErroDesenho('O desenho está vazio ou grande demais.');
  return brutas.map((x, i): FormaCasa => {
    const fz = x as Partial<FormaCasa>;
    if (!fz || typeof fz !== 'object') throw new ErroDesenho(`Peça ${i + 1} do desenho inválida.`);
    if (!Number.isInteger(fz.f) || fz.f! < 0 || fz.f! > TOTAL_FASES_CASA) throw new ErroDesenho(`Peça ${i + 1}: fase inválida.`);
    if (!ANIMS.includes(fz.anim as AnimacaoForma)) throw new ErroDesenho(`Peça ${i + 1}: animação inválida.`);
    if (!ELEMENTOS.includes(fz.el as ElementoForma)) throw new ErroDesenho(`Peça ${i + 1}: tipo de forma inválido.`);
    if (!fz.a || typeof fz.a !== 'object') throw new ErroDesenho(`Peça ${i + 1}: sem medidas.`);
    const a: Record<string, string> = {};
    for (const [k, v] of Object.entries(fz.a)) {
      const s = String(v);
      const ok = ATRIBUTOS[k];
      if (!ok || (typeof v !== 'string' && typeof v !== 'number') || !ok(s)) {
        throw new ErroDesenho(`Peça ${i + 1}: o item "${k}" não é permitido.`);
      }
      a[k] = s;
    }
    return { f: fz.f!, anim: fz.anim as AnimacaoForma, el: fz.el as ElementoForma, a };
  });
}

/** Confere o arquivo importado e devolve só o que é permitido. Lança ErroDesenho se algo não bater. */
export function validarDesenhoCasa(bruto: unknown): DesenhoCasa {
  const o = bruto as Partial<DesenhoCasa> | null;
  if (!o || typeof o !== 'object' || o.tipo !== 'desenho-casa' || o.versao !== 1 || !Array.isArray(o.formas)) {
    throw new ErroDesenho('Este arquivo não é um desenho da casa do APP OBRA.');
  }
  const r: DesenhoCasa = { tipo: 'desenho-casa', versao: 1, formas: validarFormas(o.formas) };
  if (o.vistas !== undefined) {
    if (!Array.isArray(o.vistas) || o.vistas.length > LIMITE_VISTAS) throw new ErroDesenho('Os lados da casa no arquivo não são válidos.');
    r.vistas = o.vistas.map((v) => {
      if (!v || typeof v.nome !== 'string' || !NOME_VISTA.test(v.nome) || !Array.isArray(v.formas)) throw new ErroDesenho('Um dos lados da casa no arquivo não é válido.');
      return { nome: v.nome, formas: validarFormas(v.formas) };
    });
  }
  if (o.foto !== undefined) {
    if (typeof o.foto !== 'string' || o.foto.length > LIMITE_FOTO || !FOTO.test(o.foto)) {
      throw new ErroDesenho('A imagem do projeto no arquivo não é válida.');
    }
    r.foto = o.foto;
  }
  return r;
}
