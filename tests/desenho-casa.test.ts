/** Desenho da casa: conferência do arquivo importado e montagem da cena (desenho inventado). */
import { describe, expect, it } from 'vitest';
import { ErroDesenho, preservarDadosDoApp, validarDesenhoCasa, type DesenhoCasa } from '../src/dominio';
import { cartaoCasa, cenaDaCasa, classesDaCasa, marcasDoTempo, passosDaCasa } from '../src/app/telas-casa';
import { projetoExemplo } from './exemplo';

const DESENHO: DesenhoCasa = {
  tipo: 'desenho-casa',
  versao: 1,
  formas: [
    { f: 0, anim: 'some', el: 'rect', a: { x: 10, y: 700, width: 500, height: 20, fill: '#777777' } },
    { f: 1, anim: 'de-baixo', el: 'rect', a: { x: 10, y: 400, width: 500, height: 300, fill: 'url(#tij)' } },
    { f: 13, anim: 'luz', el: 'polygon', a: { points: '100,400 120,400 140,600 80,600', fill: 'url(#cone)' } },
    { f: 1, anim: 'proj', el: 'rect', a: { x: 10, y: 400, width: 500, height: 300, fill: 'none', stroke: '#666', 'stroke-dasharray': '16 10' } },
  ],
  foto: 'data:image/jpeg;base64,AAAA',
};
const HOJE = '2026-12-31';

describe('conferência do arquivo do desenho', () => {
  it('aceita um desenho válido', () => {
    expect(validarDesenhoCasa(JSON.parse(JSON.stringify(DESENHO))).formas).toHaveLength(4);
  });
  it.each([
    ['tipo errado', { ...DESENHO, tipo: 'outro' }],
    ['sem peças', { ...DESENHO, formas: [] }],
    ['tag script', { ...DESENHO, formas: [{ ...DESENHO.formas[0], el: 'script' }] }],
    ['evento onclick', { ...DESENHO, formas: [{ ...DESENHO.formas[0], a: { onclick: 'alert(1)' } }] }],
    ['link para fora', { ...DESENHO, formas: [{ ...DESENHO.formas[0], a: { fill: 'url(https://x.com/a)' } }] }],
    ['texto com aspas', { ...DESENHO, formas: [{ ...DESENHO.formas[0], a: { x: '1" onload="x' } }] }],
    ['caminho com letras estranhas', { ...DESENHO, formas: [{ f: 0, anim: 'some', el: 'path', a: { d: 'M0 0 javascript' } }] }],
    ['fase inválida', { ...DESENHO, formas: [{ ...DESENHO.formas[0], f: 99 }] }],
    ['imagem que não é imagem', { ...DESENHO, foto: 'data:text/html;base64,PHNjcmlwdD4=' }],
    ['imagem por link', { ...DESENHO, foto: 'https://exemplo.com/casa.jpg' }],
  ])('recusa: %s', (_n, arquivo) => {
    expect(() => validarDesenhoCasa(arquivo)).toThrow(ErroDesenho);
  });
});

describe('outros lados da casa', () => {
  const fundos = [{ f: 2, anim: 'andamento' as const, el: 'polygon' as const, a: { points: '1,1 9,1 9,9', fill: '#f59e0b' } }];
  const COM_LADOS: DesenhoCasa = { ...DESENHO, vistas: [{ nome: 'Fundos', formas: fundos }] };
  it('aceita os lados e desenha cada um', () => {
    const d = validarDesenhoCasa(JSON.parse(JSON.stringify(COM_LADOS)));
    expect(d.vistas).toHaveLength(1);
    expect(cenaDaCasa(d, 2, 'x', 1).html).toContain('points="1,1 9,1 9,9"');
    expect(cenaDaCasa(d, 2, 'x', 0).html).not.toContain('points="1,1 9,1 9,9"');
    expect(cenaDaCasa(d, 2, 'x', 7).html).toBe(cenaDaCasa(d, 2, 'x', 0).html);
  });
  it.each([
    ['nome com código', [{ nome: '<img src=x>', formas: fundos }]],
    ['peça proibida', [{ nome: 'Fundos', formas: [{ ...fundos[0], el: 'image' }] }]],
    ['sem peças', [{ nome: 'Fundos', formas: [] }]],
    ['lista vazia de dados', [null]],
    ['não é lista', 'Fundos'],
    ['lados demais', Array.from({ length: 7 }, () => ({ nome: 'Fundos', formas: fundos }))],
  ])('recusa: %s', (_n, vistas) => {
    expect(() => validarDesenhoCasa({ ...DESENHO, vistas })).toThrow(ErroDesenho);
  });
  it('os botões dos lados só aparecem quando o arquivo tem lados', () => {
    expect(cartaoCasa({ ...projetoExemplo(), desenhoCasa: DESENHO }, HOJE, false).html).not.toContain('casa-vista');
    const html = cartaoCasa({ ...projetoExemplo(), desenhoCasa: COM_LADOS }, HOJE, false, 1).html;
    expect(html).toContain('>Fachada<');
    expect(html).toMatch(/data-vista="1" aria-pressed="true">Fundos</);
  });
});

describe('cena e linha do tempo', () => {
  it('marca as fases prontas e a em andamento', () => {
    expect(classesDaCasa(2)).toBe('casa ok0 ok1 and2');
    expect(classesDaCasa(13, { noite: true })).toBe('casa ok0 ok1 ok2 ok3 ok4 ok5 ok6 ok7 ok8 ok9 ok10 ok11 ok12 ok13 noite');
  });
  it('a linha do tempo vai da fase atual até a casa pronta, com datas em ordem', () => {
    const p = { ...projetoExemplo(), guia: { faseAtual: 'laje' } };
    const passos = passosDaCasa(p, HOJE);
    expect(passos[0]!.f).toBe(2);
    expect(passos.at(-1)!.f).toBe(13);
    expect(passos.at(-1)!.texto).toMatch(/Casa pronta/);
    const datas = passos.map((x) => x.data);
    expect([...datas].sort()).toEqual(datas);
  });
  it('a barra do tempo nunca repete um mês, em qualquer fase e dia', () => {
    for (const faseAtual of ['fundacao', 'laje', 'reboco', 'pintura']) {
      for (const hoje of ['2026-12-31', '2027-01-01', '2027-01-20', '2027-02-28', '2029-06-10']) {
        const m = marcasDoTempo(passosDaCasa({ ...projetoExemplo(), guia: { faseAtual } }, hoje));
        expect(new Set(m.map((x) => x.marca)).size).toBe(m.length);
        expect(m[0]).toEqual({ marca: 'Hoje', pos: 0 });
        expect(m.at(-1)!.pos).toBe(100);
        m.slice(1).forEach((x, i) => expect(x.pos - m[i]!.pos).toBeGreaterThanOrEqual(14));
      }
    }
  });
  it('de janeiro a junho, não falta nem repete mês', () => {
    const passo = (data: string, marca: string) => ({ f: 2, data, quando: '', texto: '', marca });
    const m = marcasDoTempo([passo('2027-01-01', 'Hoje'), passo('2027-06-11', 'jun/27')]);
    expect(m.map((x) => x.marca)).toEqual(['Hoje', 'fev/27', 'mar/27', 'abr/27', 'mai/27', 'jun/27']);
  });
  it('a cena só leva as peças conferidas e põe a sombra da noite antes das luzes', () => {
    const html = cenaDaCasa(DESENHO, 2).html;
    expect(html).not.toMatch(/script|onclick|https?:/);
    expect(html.indexOf('sombra-noite')).toBeLessThan(html.indexOf('class="luz"'));
    expect(html).toContain('class="g de-baixo f1"');
  });
  it('sem desenho importado, o cartão não aparece', () => {
    expect(cartaoCasa(projetoExemplo(), HOJE, false).html).toBe('');
    const p = { ...projetoExemplo(), desenhoCasa: DESENHO };
    expect(cartaoCasa(p, HOJE, true).html).toContain('checked');
  });
  it('importar a planilha de novo mantém o desenho', () => {
    const antigo = { ...projetoExemplo(), desenhoCasa: DESENHO };
    expect(preservarDadosDoApp(projetoExemplo(), antigo).desenhoCasa).toBe(DESENHO);
  });
});
