/** Telas do Guia da obra: cartão da tela inicial, lista de fases e a fase com os itens. */
import type { Projeto, RegistroItemGuia } from '../dominio';
import { DESENHOS } from '../guia/desenhos';
import { FASES, FASE_INICIAL, faseDoGuia, itensDaFase, type FaseGuia, type ItemGuia } from '../guia/conteudo';
import { bruto, h, type Bruto } from './html';
import { dataCurta } from './painel';

export type SituacaoFase = 'passou' | 'agora' | 'proxima' | 'futura';

export function faseAtualId(p: Projeto): string {
  const id = p.guia?.faseAtual ?? FASE_INICIAL;
  return faseDoGuia(id) ? id : FASE_INICIAL;
}

export function situacaoDaFase(p: Projeto, faseId: string): SituacaoFase {
  const atual = FASES.findIndex((f) => f.id === faseAtualId(p));
  const i = FASES.findIndex((f) => f.id === faseId);
  return i < atual ? 'passou' : i === atual ? 'agora' : i === atual + 1 ? 'proxima' : 'futura';
}

const registro = (p: Projeto, id: string): RegistroItemGuia => p.guia?.itens?.[id] ?? {};

export interface ResumoGuia {
  fase: FaseGuia;
  feitos: number;
  total: number;
  proximo?: ItemGuia;
  /** Itens ainda não conferidos do primeiro grupo (o "antes"), que não dá para conferir depois. */
  faltamAntes: number;
  tituloAntes: string;
}

export function resumoGuia(p: Projeto): ResumoGuia {
  const fase = faseDoGuia(faseAtualId(p))!;
  const itens = itensDaFase(fase);
  const feitos = itens.filter((i) => registro(p, i.id).feito).length;
  const proximo = itens.find((i) => !registro(p, i.id).feito);
  const antes = fase.grupos[0]!;
  return {
    fase,
    feitos,
    total: itens.length,
    ...(proximo ? { proximo } : {}),
    faltamAntes: antes.itens.filter((i) => !registro(p, i.id).feito).length,
    tituloAntes: antes.titulo.toLowerCase(),
  };
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const ROTULO: Record<SituacaoFase, [string, string]> = {
  passou: ['Passou', 'p-cinza'],
  agora: ['Agora', 'p-warn'],
  proxima: ['Próxima', 'p-info'],
  futura: ['', ''],
};

/** Cartão da tela inicial. */
export function cartaoGuia(r: ResumoGuia): Bruto {
  const completa = r.feitos === r.total;
  return h`<section class="card" aria-labelledby="t-guia">
    <div class="row"><h2 id="t-guia">Guia da obra</h2><span class="pill p-warn">${r.fase.nome} · agora</span></div>
    <p class="guia-fase-nome">${r.fase.icone} ${r.fase.nome}</p>
    <div class="guia-trilho"><i data-largura="${pct(r.feitos, r.total)}"></i></div>
    <p class="note">${r.feitos} de ${r.total} itens conferidos${r.proximo ? h` · próximo: <b>${r.proximo.texto}</b>` : ''}</p>
    ${
      r.faltamAntes > 0 && r.feitos > 0
        ? h`<div class="alert a-info"><span class="e" aria-hidden="true">ℹ️</span><span>Faltam ${r.faltamAntes} ${r.faltamAntes > 1 ? 'itens' : 'item'} de <b>${r.tituloAntes}</b>. Confira antes de seguir.</span></div>`
        : ''
    }
    ${completa ? h`<div class="alert a-ok"><span class="e" aria-hidden="true">✅</span><span>Todos os itens desta fase foram conferidos.</span></div>` : ''}
    <button class="btn sec" data-acao="guia-fase" data-fase="${r.fase.id}">Abrir o guia: ${r.fase.nome.toLowerCase()}</button>
  </section>`;
}

/** Lista das fases (em Mais). */
export function telaGuia(p: Projeto): Bruto {
  return h`<button class="voltar" data-acao="mais">‹ Mais</button>
  <header class="title"><h1>Guia da obra</h1></header>
  <ul class="card lista guia-lista">${FASES.map((f) => {
    const s = situacaoDaFase(p, f.id);
    const itens = itensDaFase(f);
    const feitos = itens.filter((i) => registro(p, i.id).feito).length;
    const [rotulo, classe] = ROTULO[s];
    const detalhe = feitos ? `${feitos} de ${itens.length} conferidos` : s === 'passou' ? `Fase encerrada · ${itens.length} itens` : `${itens.length} itens`;
    return h`<li><button class="item guia-item ${s === 'agora' ? 'agora' : ''}" data-acao="guia-fase" data-fase="${f.id}">
      <span class="guia-ico" aria-hidden="true">${f.icone}</span>
      <span class="guia-t"><b>${f.nome}</b><span>${detalhe}</span></span>
      ${rotulo ? h`<span class="pill ${classe}">${rotulo}</span>` : ''}
    </button></li>`;
  })}</ul>
  <p class="note centro">Este guia ajuda a acompanhar e a perguntar. Ele não substitui o engenheiro responsável pela obra.</p>`;
}

function itemGuia(p: Projeto, item: ItemGuia): Bruto {
  const r = registro(p, item.id);
  const ce = item.certoErrado;
  return h`<li class="chk">
    <label class="chk-l"><input type="checkbox" data-guia="${item.id}" ${r.feito ? bruto('checked') : ''}>
      <span>${item.texto}${item.dica ? h`<small>${item.dica}</small>` : ''}${r.feito ? h`<span class="feito">✓ conferido em ${dataCurta(r.feito)}</span>` : ''}</span></label>
    ${r.nota ? h`<p class="guia-nota">Nota ${r.notaEm ? dataCurta(r.notaEm) : ''}: ${r.nota}</p>` : ''}
    ${
      ce && DESENHOS[ce.certo] && DESENHOS[ce.errado]
        ? h`<details class="guia-det" data-det="${item.id}:ce"><summary>ver certo × errado</summary>
        <div class="ce"><div class="ce-c">✅ Certo${bruto(DESENHOS[ce.certo]!)}<p>${ce.legendaCerto}</p></div>
        <div class="ce-e">❌ Errado${bruto(DESENHOS[ce.errado]!)}<p>${ce.legendaErrado}</p></div></div></details>`
        : ''
    }
    <details class="guia-det" data-det="${item.id}:nota"><summary>${r.nota ? 'editar nota' : '+ nota'}</summary>
      <form class="linha-add" data-guia-nota="${item.id}" autocomplete="off">
        <input name="nota" maxlength="500" value="${r.nota ?? ''}" placeholder="Ex.: engenheiro conferiu" aria-label="Nota sobre: ${item.texto}"><button class="btn-mini" type="submit">Salvar</button>
      </form></details>
  </li>`;
}

/** Uma fase com o desenho, os itens, os alertas e as perguntas. */
export function telaFase(p: Projeto, faseId: string): Bruto {
  const f = faseDoGuia(faseId) ?? faseDoGuia(FASE_INICIAL)!;
  const s = situacaoDaFase(p, f.id);
  const itens = itensDaFase(f);
  const feitos = itens.filter((i) => registro(p, i.id).feito).length;
  const busca = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(f.busca)}`;
  return h`<button class="voltar" data-acao="guia">‹ Guia da obra</button>
  <header class="title"><h1>${f.nome}</h1></header>
  <section class="card">
    <div class="row"><span class="sub">${feitos} de ${itens.length} conferidos</span>${ROTULO[s][0] ? h`<span class="pill ${ROTULO[s][1]}">${ROTULO[s][0]}</span>` : ''}</div>
    <div class="guia-trilho"><i data-largura="${pct(feitos, itens.length)}"></i></div>
    ${s !== 'agora' ? h`<button class="btn sec" data-acao="guia-fase-atual" data-fase="${f.id}">A obra está nesta fase agora</button>` : ''}
  </section>
  ${
    f.desenho && DESENHOS[f.desenho]
      ? h`<section class="card"><h2>Como deve ficar (corte)</h2>
      <button class="guia-desenho" data-acao="guia-ampliar" aria-label="Ampliar o desenho">${bruto(DESENHOS[f.desenho]!)}</button>
      <p class="note">Toque no desenho para ampliar. Os nomes são os mesmos usados nos itens da lista.</p></section>`
      : ''
  }
  <section class="card"><h2>Como é feita</h2><p class="texto">${f.como}</p>
    <a class="btn sec" href="${busca}" target="_blank" rel="noopener noreferrer">🔎 Ver fotos reais no Safari</a>
    <p class="note">Abre a busca de fotos no Safari. As fotos são de outras obras e nem todas mostram o jeito certo: use para ter uma ideia, e a lista para conferir.</p>
  </section>
  ${f.grupos.map((g) => {
    const n = g.itens.filter((i) => registro(p, i.id).feito).length;
    return h`<section class="card"><div class="row"><h2>${g.titulo}</h2><span class="note">${n} de ${g.itens.length}</span></div>
      <ul class="guia-itens">${g.itens.map((i) => itemGuia(p, i))}</ul></section>`;
  })}
  <section class="card"><h2>Chame o engenheiro se…</h2>
    <div class="alert a-problema"><span class="e" aria-hidden="true">⚠️</span><ul class="guia-pts">${f.alertas.map((a) => h`<li>${a}</li>`)}</ul></div>
    ${f.normal ? h`<p class="note">Normal: ${f.normal}</p>` : ''}
  </section>
  <section class="card"><h2>Perguntas para o engenheiro</h2><ul class="guia-pts">${f.perguntas.map((q) => h`<li>${q}</li>`)}</ul></section>
  <p class="note centro">Orientações gerais: medidas e prazos são sempre os do projeto, do fabricante e do engenheiro responsável.</p>`;
}

