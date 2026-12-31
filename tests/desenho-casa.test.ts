/** Desenho da casa: conferência do arquivo importado e montagem da cena (desenho inventado). */
import { describe, expect, it } from 'vitest';
import { ErroDesenho, preservarDadosDoApp, validarDesenhoCasa, type DesenhoCasa } from '../src/dominio';
import { cartaoCasa, cenaDaCasa, classesDaCasa, passosDaCasa } from '../src/app/telas-casa';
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
