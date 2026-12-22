/**
 * Gerador de arquivos .xlsx SEM bibliotecas externas.
 * Monta os XMLs mínimos que o Excel exige e empacota num ZIP (sem compressão, com CRC32).
 * Cada célula pode ter valor, fórmula (com o resultado já calculado) e um estilo.
 */

export type Estilo = 'normal' | 'titulo' | 'cabecalho' | 'dinheiro' | 'data' | 'percentual' | 'mes' | 'nota' | 'total';

const IDS_ESTILO: Record<Estilo, number> = {
  normal: 0, titulo: 1, cabecalho: 2, dinheiro: 3, data: 4, percentual: 5, mes: 6, nota: 7, total: 8,
};

export interface CelulaEscrita {
  /** Valor (ou resultado já calculado da fórmula). Datas: número de série do Excel. */
  v?: string | number | boolean | null;
  /** Fórmula sem o "=" inicial. */
  f?: string;
  e?: Estilo;
}

export interface AbaEscrita {
  nome: string;
  celulas: Map<string, CelulaEscrita>;
  larguras?: Record<string, number>;
  /** Linhas fixas no topo ao rolar (ex.: 7 = cabeçalho na linha 7). */
  congelarAte?: number;
}

export function novaAba(nome: string, larguras?: Record<string, number>): AbaEscrita {
  return { nome, celulas: new Map(), ...(larguras ? { larguras } : {}) };
}

export function escrever(aba: AbaEscrita, ref: string, c: CelulaEscrita | string | number | null | undefined, e?: Estilo): void {
  if (c === undefined || c === null || c === '') return;
  const cel: CelulaEscrita = typeof c === 'object' ? { ...c } : { v: c };
  if (e) cel.e = e;
  aba.celulas.set(ref, cel);
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    // caracteres de controle não são permitidos em XML
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

function colunaParaNumero(col: string): number {
  return [...col].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
}

function partesRef(ref: string): [string, number] {
  const m = /^([A-Z]+)(\d+)$/.exec(ref);
  if (!m) throw new Error(`Referência inválida: ${ref}`);
  return [m[1]!, Number(m[2])];
}

function xmlCelula(ref: string, c: CelulaEscrita): string {
  const s = c.e && c.e !== 'normal' ? ` s="${IDS_ESTILO[c.e]}"` : '';
  const f = c.f !== undefined ? `<f>${esc(c.f)}</f>` : '';
  const v = c.v;
  if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${s}>${f}<v>${v}</v></c>`;
  if (typeof v === 'boolean') return `<c r="${ref}"${s} t="b">${f}<v>${v ? 1 : 0}</v></c>`;
  if (typeof v === 'string') {
    return c.f !== undefined
      ? `<c r="${ref}"${s} t="str">${f}<v>${esc(v)}</v></c>`
      : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }
  return `<c r="${ref}"${s}>${f}</c>`;
}

function xmlAba(aba: AbaEscrita): string {
  const linhas = new Map<number, [number, string][]>();
  for (const [ref, c] of aba.celulas) {
    const [col, lin] = partesRef(ref);
    const l = linhas.get(lin) ?? [];
    l.push([colunaParaNumero(col), xmlCelula(ref, c)]);
    linhas.set(lin, l);
  }
  const corpo = [...linhas.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, cs]) => `<row r="${n}">${cs.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('')}</row>`)
    .join('');
  const cols = aba.larguras
    ? `<cols>${Object.entries(aba.larguras)
        .map(([c, w]) => `<col min="${colunaParaNumero(c)}" max="${colunaParaNumero(c)}" width="${w}" customWidth="1"/>`)
        .join('')}</cols>`
    : '';
  const painel = aba.congelarAte
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${aba.congelarAte}" topLeftCell="A${aba.congelarAte + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${painel}${cols}<sheetData>${corpo}</sheetData></worksheet>`;
}

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="mm/yyyy"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF6B7280"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFCCFBF1"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="9">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="4" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** Gera os bytes do .xlsx. */
export function gerarXlsx(abas: AbaEscrita[]): Uint8Array<ArrayBuffer> {
  const nomes = abas.map((a) => a.nome);
  if (new Set(nomes).size !== nomes.length) throw new Error('Nomes de aba repetidos.');
  const arquivos: [string, string][] = [
    [
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${abas
        .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
        .join('')}</Types>`,
    ],
    [
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      'xl/workbook.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${abas
        .map((a, i) => `<sheet name="${esc(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas
        .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join('')}<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', ESTILOS],
    ...abas.map((a, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, xmlAba(a)]),
  ];
  return zipSemCompressao(arquivos.map(([n, t]) => [n, new TextEncoder().encode(t)]));
}

// ---------------------------------------------------------------- ZIP

const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TABELA_CRC[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipSemCompressao(arquivos: [string, Uint8Array][]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const partes: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [nome, dados] of arquivos) {
    const n = enc.encode(nome);
    const crc = crc32(dados);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // versão necessária
    local.setUint16(6, 0x0800, true); // nomes em UTF-8
    local.setUint16(12, 0x21, true); // data fixa (1980-01-01)
    local.setUint32(14, crc, true);
    local.setUint32(18, dados.length, true);
    local.setUint32(22, dados.length, true);
    local.setUint16(26, n.length, true);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(14, 0x21, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, dados.length, true);
    cd.setUint32(24, dados.length, true);
    cd.setUint16(28, n.length, true);
    cd.setUint32(42, offset, true);
    partes.push(new Uint8Array(local.buffer), n, dados);
    central.push(new Uint8Array(cd.buffer), n);
    offset += 30 + n.length + dados.length;
  }
  const tamCentral = central.reduce((s, x) => s + x.length, 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true);
  fim.setUint16(8, arquivos.length, true);
  fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, tamCentral, true);
  fim.setUint32(16, offset, true);
  const tudo = [...partes, ...central, new Uint8Array(fim.buffer)];
  const r = new Uint8Array(tudo.reduce((s, x) => s + x.length, 0));
  let p = 0;
  for (const x of tudo) {
    r.set(x, p);
    p += x.length;
  }
  return r;
}
