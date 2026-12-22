/**
 * Monta um arquivo .xlsx de mentira, em memória, para os testes públicos.
 * Só dados inventados. Cada célula: valor simples ou { v, f } (valor calculado + fórmula).
 */
type Valor = string | number | boolean | null;
export type CelulaFicticia = Valor | { v: Valor; f: string };
export type Pasta = Record<string, Record<string, CelulaFicticia>>;

const enc = new TextEncoder();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Data "AAAA-MM-DD" → número de série do Excel. */
export function serial(data: string): number {
  return (Date.parse(`${data}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000;
}

function xmlAba(celulas: Record<string, CelulaFicticia>, textos: string[]): string {
  const porLinha = new Map<number, string[]>();
  for (const [ref, c] of Object.entries(celulas)) {
    const linha = Number(/\d+/.exec(ref)![0]);
    const { v, f } = typeof c === 'object' && c !== null ? c : { v: c, f: undefined };
    let x = `<c r="${ref}"`;
    let corpo = f !== undefined ? `<f>${esc(f)}</f>` : '';
    if (typeof v === 'string') {
      if (f !== undefined) {
        x += ' t="str"';
        corpo += `<v>${esc(v)}</v>`;
      } else {
        let i = textos.indexOf(v);
        if (i < 0) i = textos.push(v) - 1;
        x += ' t="s"';
        corpo += `<v>${i}</v>`;
      }
    } else if (typeof v === 'boolean') {
      x += ' t="b"';
      corpo += `<v>${v ? 1 : 0}</v>`;
    } else if (typeof v === 'number') corpo += `<v>${v}</v>`;
    const l = porLinha.get(linha) ?? [];
    l.push(`${x}>${corpo}</c>`);
    porLinha.set(linha, l);
  }
  const linhas = [...porLinha.entries()].sort((a, b) => a[0] - b[0]).map(([n, cs]) => `<row r="${n}">${cs.join('')}</row>`);
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet><sheetData>${linhas.join('')}</sheetData></worksheet>`;
}

async function deflate(b: Uint8Array): Promise<Uint8Array> {
  const s = new Blob([b as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

/** ZIP simples (sem CRC: o leitor do app não depende dele). Arquivos de aba vão compactados. */
async function zip(arquivos: [string, string][]): Promise<Uint8Array> {
  const partes: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [nome, conteudo] of arquivos) {
    const original = enc.encode(conteudo);
    const compactar = nome.includes('worksheets');
    const dados = compactar ? await deflate(original) : original;
    const n = enc.encode(nome);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(8, compactar ? 8 : 0, true);
    local.setUint32(18, dados.length, true);
    local.setUint32(22, original.length, true);
    local.setUint16(26, n.length, true);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(10, compactar ? 8 : 0, true);
    cd.setUint32(20, dados.length, true);
    cd.setUint32(24, original.length, true);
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

export async function montarXlsx(pasta: Pasta): Promise<Uint8Array> {
  const textos: string[] = [];
  const nomes = Object.keys(pasta);
  const abas = nomes.map((n, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, xmlAba(pasta[n]!, textos)]);
  const workbook = `<?xml version="1.0"?><workbook xmlns:r="r"><sheets>${nomes
    .map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
    .join('')}</sheets></workbook>`;
  const rels = `<?xml version="1.0"?><Relationships>${nomes
    .map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`)
    .join('')}</Relationships>`;
  const shared = `<?xml version="1.0"?><sst>${textos.map((t) => `<si><t>${esc(t)}</t></si>`).join('')}</sst>`;
  return zip([['xl/workbook.xml', workbook], ['xl/_rels/workbook.xml.rels', rels], ['xl/sharedStrings.xml', shared], ...abas]);
}
