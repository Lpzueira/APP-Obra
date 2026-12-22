/**
 * Leitor de planilhas .xlsx SEM bibliotecas externas.
 *
 * Um .xlsx é um arquivo ZIP com XMLs dentro. Aqui:
 *  1. lemos o índice do ZIP;
 *  2. descompactamos cada XML com o DecompressionStream nativo (iPhone/Safari 16.4+ e Node 18+);
 *  3. extraímos de cada célula o VALOR já calculado pelo Excel e, se houver, a FÓRMULA.
 *
 * Por que não usar uma biblioteca: as opções conhecidas estão sem manutenção e com falhas de
 * segurança em dependências. Este leitor só LÊ: não executa fórmulas, macros nem links externos.
 */

export type ValorCelula = string | number | boolean | null;

export interface Celula {
  valor: ValorCelula;
  /** Texto da fórmula ("" se for cópia de fórmula compartilhada); ausente se não for fórmula. */
  formula?: string;
}

export interface PlanilhaLida {
  abas: string[];
  /** true se o arquivo usa o calendário de 1904 (raro; Mac antigo). */
  data1904: boolean;
  celula(aba: string, ref: string): Celula;
}

const LIMITE_ARQUIVO = 30 * 1024 * 1024; // 30 MB
const LIMITE_DESCOMPACTADO = 200 * 1024 * 1024; // proteção contra "zip bomb"

export class ErroPlanilha extends Error {}

// ---------------------------------------------------------------- ZIP

interface EntradaZip {
  nome: string;
  metodo: number;
  tamanhoCompactado: number;
  tamanhoOriginal: number;
  offsetLocal: number;
}

function lerIndiceZip(b: Uint8Array): Map<string, EntradaZip> {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // Fim do diretório central: assinatura 0x06054b50, procurada de trás para frente
  let fim = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65_535); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      fim = i;
      break;
    }
  }
  if (fim < 0) throw new ErroPlanilha('O arquivo não é uma planilha .xlsx válida.');
  const total = dv.getUint16(fim + 10, true);
  let p = dv.getUint32(fim + 16, true);
  const dec = new TextDecoder();
  const entradas = new Map<string, EntradaZip>();
  for (let n = 0; n < total; n++) {
    if (p + 46 > b.length || dv.getUint32(p, true) !== 0x02014b50) {
      throw new ErroPlanilha('O arquivo .xlsx está corrompido.');
    }
    const tamNome = dv.getUint16(p + 28, true);
    const tamExtra = dv.getUint16(p + 30, true);
    const tamComent = dv.getUint16(p + 32, true);
    const nome = dec.decode(b.subarray(p + 46, p + 46 + tamNome));
    entradas.set(nome, {
      nome,
      metodo: dv.getUint16(p + 10, true),
      tamanhoCompactado: dv.getUint32(p + 20, true),
      tamanhoOriginal: dv.getUint32(p + 24, true),
      offsetLocal: dv.getUint32(p + 42, true),
    });
    p += 46 + tamNome + tamExtra + tamComent;
  }
  return entradas;
}

async function descompactar(dados: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([dados as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function lerArquivoZip(b: Uint8Array, e: EntradaZip): Promise<string> {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const p = e.offsetLocal;
  if (dv.getUint32(p, true) !== 0x04034b50) throw new ErroPlanilha('O arquivo .xlsx está corrompido.');
  const inicio = p + 30 + dv.getUint16(p + 26, true) + dv.getUint16(p + 28, true);
  const bruto = b.subarray(inicio, inicio + e.tamanhoCompactado);
  let dados: Uint8Array;
  if (e.metodo === 0) dados = bruto;
  else if (e.metodo === 8) dados = await descompactar(bruto);
  else throw new ErroPlanilha('Compactação do .xlsx não suportada.');
  return new TextDecoder().decode(dados);
}

// ---------------------------------------------------------------- XML

function decodificarXml(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e: string) => {
    if (e === 'amp') return '&';
    if (e === 'lt') return '<';
    if (e === 'gt') return '>';
    if (e === 'quot') return '"';
    if (e === 'apos') return "'";
    const cod = e.startsWith('#x') ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return String.fromCodePoint(cod);
  });
}

function atributo(tag: string, nome: string): string | undefined {
  const m = new RegExp(`\\s${nome}="([^"]*)"`).exec(tag);
  return m ? decodificarXml(m[1]!) : undefined;
}

/** Texto de um <si> ou <is>: junta os <t>, ignorando a parte fonética (<rPh>). */
function textoRico(xml: string): string {
  const semFonetica = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
  let r = '';
  for (const m of semFonetica.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g)) r += decodificarXml(m[1] ?? '');
  return r;
}

function lerTextosCompartilhados(xml: string | undefined): string[] {
  if (!xml) return [];
  return [...xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>|<si\b[^>]*\/>/g)].map((m) => textoRico(m[1] ?? ''));
}

function lerAba(xml: string, textos: string[]): Map<string, Celula> {
  const celulas = new Map<string, Celula>();
  const dados = /<sheetData\b[^>]*>([\s\S]*?)<\/sheetData>/.exec(xml)?.[1] ?? '';
  for (const m of dados.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attrs = m[1] ?? '';
    const corpo = m[2] ?? '';
    const ref = atributo(attrs, 'r');
    if (!ref) continue;
    const tipo = atributo(attrs, 't');
    const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(corpo)?.[1];
    const fm = /<f\b[^>]*>([\s\S]*?)<\/f>|<f\b[^>]*\/>/.exec(corpo);
    let valor: ValorCelula = null;
    if (tipo === 'inlineStr') valor = textoRico(/<is\b[^>]*>([\s\S]*?)<\/is>/.exec(corpo)?.[1] ?? '');
    else if (v !== undefined) {
      const bruto = decodificarXml(v);
      if (tipo === 's') valor = textos[Number(bruto)] ?? '';
      else if (tipo === 'str') valor = bruto;
      else if (tipo === 'b') valor = bruto === '1';
      else if (tipo === 'e') valor = null; // erro (#N/D, #REF!…)
      else valor = Number(bruto);
    }
    const cel: Celula = { valor };
    if (fm) cel.formula = decodificarXml(fm[1] ?? '');
    if (valor !== null || cel.formula !== undefined) celulas.set(ref.toUpperCase(), cel);
  }
  return celulas;
}

function caminhoAlvo(alvo: string): string {
  const limpo = alvo.replace(/^\//, '');
  return limpo.startsWith('xl/') ? limpo : `xl/${limpo}`;
}

// ---------------------------------------------------------------- público

/** Lê um arquivo .xlsx (bytes) e devolve um acesso às células por aba e referência ("B3"). */
export async function lerXlsx(arquivo: ArrayBuffer | Uint8Array): Promise<PlanilhaLida> {
  const b = arquivo instanceof Uint8Array ? arquivo : new Uint8Array(arquivo);
  if (b.length > LIMITE_ARQUIVO) throw new ErroPlanilha('Planilha grande demais (máximo 30 MB).');
  const indice = lerIndiceZip(b);
  const totalOriginal = [...indice.values()].reduce((s, e) => s + e.tamanhoOriginal, 0);
  if (totalOriginal > LIMITE_DESCOMPACTADO) throw new ErroPlanilha('Planilha grande demais ao abrir.');

  const ler = async (nome: string) => {
    const e = indice.get(nome);
    return e ? lerArquivoZip(b, e) : undefined;
  };
  const workbook = await ler('xl/workbook.xml');
  const rels = await ler('xl/_rels/workbook.xml.rels');
  if (!workbook || !rels) throw new ErroPlanilha('O arquivo não parece ser uma planilha do Excel.');

  const alvos = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = atributo(m[1]!, 'Id');
    const alvo = atributo(m[1]!, 'Target');
    if (id && alvo) alvos.set(id, caminhoAlvo(alvo));
  }
  const textos = lerTextosCompartilhados(await ler('xl/sharedStrings.xml'));
  const data1904 = /<workbookPr\b[^>]*\sdate1904="(1|true)"/.test(workbook);

  const abas = new Map<string, Map<string, Celula>>();
  for (const m of workbook.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const nome = atributo(m[1]!, 'name');
    const rid = /\sr:id="([^"]*)"/.exec(m[1]!)?.[1];
    const caminho = rid ? alvos.get(rid) : undefined;
    const xml = caminho ? await ler(caminho) : undefined;
    if (nome && xml) abas.set(nome, lerAba(xml, textos));
  }

  const vazia: Celula = { valor: null };
  return {
    abas: [...abas.keys()],
    data1904,
    celula(aba, ref) {
      return abas.get(aba)?.get(ref.toUpperCase()) ?? vazia;
    },
  };
}

/** Converte o número de série de data do Excel em "AAAA-MM-DD". */
export function serialParaData(serial: number, data1904 = false): string {
  const dias = Math.floor(serial) + (data1904 ? 1462 : 0);
  const ms = Date.UTC(1899, 11, 30) + dias * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}
