/** Guia da obra (dados inventados). */
import { describe, expect, it } from 'vitest';
import { ErroOperacao, anotarItemGuia, definirFaseAtual, marcarItemGuia } from '../src/dominio';
import { FASES, itensDaFase } from '../src/guia/conteudo';
import { DESENHOS } from '../src/guia/desenhos';
import { cartaoGuia, resumoGuia, situacaoDaFase, telaFase, telaGuia } from '../src/app/telas-guia';
import { projetoExemplo } from './exemplo';

describe('conteúdo do guia', () => {
  it('tem as 13 fases, com ids de itens únicos e desenhos que existem', () => {
    expect(FASES.map((f) => f.id)).toEqual([
      'fundacao', 'alvenaria', 'laje', 'telhado', 'instalacoes', 'impermeabilizacao', 'reboco',
      'contrapiso', 'revestimentos', 'esquadrias', 'loucas', 'pintura', 'entrega',
    ]);
    const ids = FASES.flatMap((f) => itensDaFase(f).map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FASES) {
      expect(f.alertas.length).toBeGreaterThan(0);
      expect(f.perguntas.length).toBeGreaterThan(0);
      if (f.desenho) expect(DESENHOS[f.desenho]).toBeDefined();
      for (const i of itensDaFase(f)) if (i.certoErrado) {
        expect(DESENHOS[i.certoErrado.certo]).toBeDefined();
        expect(DESENHOS[i.certoErrado.errado]).toBeDefined();
      }
    }
    for (const svg of Object.values(DESENHOS)) expect(svg).not.toMatch(/style=|<script|href=/);
  });
});

describe('operações', () => {
  it('marca com a data, mantém a data ao marcar de novo e desmarca', () => {
    let p = marcarItemGuia(projetoExemplo(), 'laje-escoras', true, '2030-01-05');
    p = marcarItemGuia(p, 'laje-escoras', true, '2030-01-09');
    expect(p.guia?.itens?.['laje-escoras']).toEqual({ feito: '2030-01-05' });
    p = marcarItemGuia(p, 'laje-escoras', false, '2030-01-09');
    expect(p.guia?.itens?.['laje-escoras']).toBeUndefined();
  });
  it('guarda a nota, mesmo sem marcar, e apaga com texto vazio', () => {
    let p = anotarItemGuia(projetoExemplo(), 'laje-nf', '  fck 25 na nota ', '2030-01-05');
    expect(p.guia?.itens?.['laje-nf']).toEqual({ nota: 'fck 25 na nota', notaEm: '2030-01-05' });
    p = anotarItemGuia(p, 'laje-nf', '', '2030-01-06');
    expect(p.guia?.itens?.['laje-nf']).toBeUndefined();
    expect(() => anotarItemGuia(p, 'x', 'a'.repeat(501), '2030-01-06')).toThrow(ErroOperacao);
  });
  it('começa na laje (fundação e alvenaria já passaram) e muda a fase atual', () => {
    const p = projetoExemplo();
    expect(situacaoDaFase(p, 'fundacao')).toBe('passou');
    expect(situacaoDaFase(p, 'alvenaria')).toBe('passou');
    expect(situacaoDaFase(p, 'laje')).toBe('agora');
    expect(situacaoDaFase(p, 'telhado')).toBe('proxima');
    const q = definirFaseAtual(p, 'telhado');
    expect(situacaoDaFase(q, 'laje')).toBe('passou');
    expect(situacaoDaFase(q, 'telhado')).toBe('agora');
  });
});

describe('telas', () => {
  it('resumo e cartão da tela inicial', () => {
    let p = projetoExemplo();
    p = marcarItemGuia(p, 'laje-escoras', true, '2030-01-05');
    const r = resumoGuia(p);
    expect(r.fase.id).toBe('laje');
    expect(r.feitos).toBe(1);
    expect(r.proximo?.id).toBe('laje-linhas');
    const html = cartaoGuia(r).html;
    expect(html).toContain('1 de 18 itens conferidos');
    expect(html).toContain('Faltam 8 itens de <b>antes de concretar</b>');
  });
  it('fase com desenho, certo × errado, nota escapada e busca no Safari', () => {
    const p = anotarItemGuia(marcarItemGuia(projetoExemplo(), 'laje-escoras', true, '2030-01-05'), 'laje-escoras', '<b>x</b>', '2030-01-05');
    const html = telaFase(p, 'laje').html;
    expect(html).toContain('Capa de concreto');
    expect(html).toContain('ver certo × errado');
    expect(html).toContain('✓ conferido em 5/jan');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('href="https://www.google.com/search?tbm=isch&amp;q=laje%20treli%C3%A7ada%20EPS%20escoramento"');
    expect(html).not.toMatch(/style=/);
    expect(telaGuia(p).html).toContain('1 de 18 conferidos');
  });
});

describe('reimportar a planilha', () => {
  it('mantém guia, andamento e checklist da vistoria; o resto vem da planilha nova', async () => {
    const { preservarDadosDoApp } = await import('../src/dominio');
    let antigo = marcarItemGuia(projetoExemplo(), 'laje-nf', true, '2030-01-05');
    antigo = { ...antigo, andamentoEstimado: [{ data: '2030-01-25', percentual: 0.5 }], caixa: { ...antigo.caixa, checklists: { '2': [{ texto: 'Ver fiação', feito: true }] } } };
    const novo = { ...projetoExemplo(), categorias: ['Nova'] };
    const r = preservarDadosDoApp(novo, antigo);
    expect(r.categorias).toEqual(['Nova']);
    expect(r.guia?.itens?.['laje-nf']?.feito).toBe('2030-01-05');
    expect(r.andamentoEstimado).toHaveLength(1);
    expect(r.caixa.checklists?.['2']).toHaveLength(1);
    expect(preservarDadosDoApp(novo, undefined)).toBe(novo);
  });
});

describe('desenhos das fases', () => {
  it('todas as 13 fases têm desenho, sem estilo embutido nem script', async () => {
    const { FASES } = await import('../src/guia/conteudo');
    const { DESENHOS } = await import('../src/guia/desenhos');
    for (const f of FASES) {
      const svg = DESENHOS[f.desenho ?? ''];
      expect(svg, f.id).toBeDefined();
      expect(svg).toMatch(/^<svg class="guia-svg"/);
      expect(svg).toMatch(/aria-label="[^"]{20,}"/);
      expect(svg).not.toMatch(/style=|<script|on[a-z]+=|href=|undefined|NaN/);
    }
  });
});

describe('certo × errado', () => {
  it('toda fase tem pelo menos um, e todos os desenhos existem e são seguros', async () => {
    const { FASES, itensDaFase } = await import('../src/guia/conteudo');
    const { DESENHOS } = await import('../src/guia/desenhos');
    for (const f of FASES) {
      const ces = itensDaFase(f).map((i) => i.certoErrado).filter((c) => c);
      expect(ces.length, f.id).toBeGreaterThan(0);
      for (const c of ces) for (const k of [c!.certo, c!.errado]) {
        expect(DESENHOS[k], k).toMatch(/^<svg viewBox="0 0 150 \d+" role="img" aria-label="[^"]{15,}">/);
        expect(DESENHOS[k]).not.toMatch(/style=|<script|on[a-z]+=|href=|undefined|NaN/);
      }
    }
  });
});
