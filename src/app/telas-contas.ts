/** Tela Contas (lista agrupada por dia) e o painel de detalhe/pagamento de uma conta. */
import {
  ORIGENS,
  statusDo,
  titulosDoProjeto,
  foraDoOrcamento,
  formatarReais as reais,
  centavosParaReais,
  type Centavos,
  type DataISO,
  type Projeto,
  type Titulo,
} from '../dominio';
import { bruto, h, type Bruto } from './html';
import { dataCurta } from './painel';

export type FiltroContas = 'apagar' | 'pagas' | 'todas';

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function rotuloDia(d: DataISO | undefined, hoje: DataISO): string {
  if (!d) return 'Sem data';
  const dias = Math.round((Date.parse(d) - Date.parse(hoje)) / 86_400_000);
  const sem = DIAS[new Date(`${d}T00:00:00Z`).getUTCDay()];
  const base = `${sem}, ${dataCurta(d)}${d.slice(0, 4) !== hoje.slice(0, 4) ? `/${d.slice(2, 4)}` : ''}`;
  if (dias === 0) return `Hoje · ${base}`;
  if (dias === 1) return `Amanhã · ${base}`;
  if (dias === -1) return `Ontem · ${base}`;
  return base;
}

function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Lista filtrada e ordenada (função pura, testável). */
export function listarContas(p: Projeto, hoje: DataISO, filtro: FiltroContas, busca = '', categoria = ''): Titulo[] {
  const termo = normalizar(busca.trim());
  const dataDe = (t: Titulo) => (statusDo(t, hoje) === 'Pago' ? t.pagamento!.data : t.vencimento) ?? '9999';
  return titulosDoProjeto(p, hoje)
    .filter((t) => !foraDoOrcamento(p, t)) // a gaveta da etapa futura fica em Mais → Etapa 2 (adiantado)
    .filter((t) => {
      const pago = statusDo(t, hoje) === 'Pago';
      if (filtro === 'apagar' && pago) return false;
      if (filtro === 'pagas' && !pago) return false;
      if (categoria && t.categoria !== categoria) return false;
      if (!termo) return true;
      return normalizar(`${t.fornecedor} ${t.descricao} ${t.categoria} ${t.etapa}`).includes(termo);
    })
    .sort((a, b) => {
      const [x, y] = [dataDe(a), dataDe(b)];
      const ordem = x < y ? -1 : x > y ? 1 : a.chave.localeCompare(b.chave);
      return filtro === 'pagas' ? -ordem : ordem;
    });
}

/** Categorias que têm alguma conta, em ordem alfabética (para o seletor). */
export function categoriasComContas(p: Projeto, hoje: DataISO): string[] {
  return [...new Set(listarContas(p, hoje, 'todas').map((t) => t.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export interface SomaContas {
  pago: Centavos;
  qtdPagas: number;
  aPagar: Centavos;
  qtdAPagar: number;
  total: Centavos;
}

/** Soma do que já foi pago e do que falta na categoria/busca (não depende do filtro A pagar/Pagas/Todas). */
export function somarContas(p: Projeto, hoje: DataISO, busca = '', categoria = ''): SomaContas {
  const pagas = listarContas(p, hoje, 'pagas', busca, categoria);
  const abertas = listarContas(p, hoje, 'apagar', busca, categoria);
  const soma = (ts: Titulo[]) => ts.reduce((s, t) => s + t.valor, 0);
  const pago = soma(pagas);
  const aPagar = soma(abertas);
  return { pago, qtdPagas: pagas.length, aPagar, qtdAPagar: abertas.length, total: pago + aPagar };
}

/** Cartão com a somatória: aparece ao escolher uma categoria ou buscar. */
function cartaoSoma(p: Projeto, hoje: DataISO, busca: string, categoria: string): Bruto {
  const termo = busca.trim();
  if (!categoria && !termo) return h``;
  const s = somarContas(p, hoje, busca, categoria);
  if (s.qtdPagas + s.qtdAPagar === 0) return h``;
  const titulo = [categoria, termo ? `“${termo}”` : ''].filter(Boolean).join(' · ');
  const qtd = (n: number) => `${n} conta${n === 1 ? '' : 's'}`;
  return h`<section class="card soma" aria-label="Soma de ${titulo}">
    <h2>${titulo}</h2>
    <div class="soma-pago"><span>Já pago</span><b>${reais(s.pago)}</b><small>${qtd(s.qtdPagas)}</small></div>
    <div class="soma-resto"><span>A pagar <b>${reais(s.aPagar)}</b> <small>${qtd(s.qtdAPagar)}</small></span><span>Total <b>${reais(s.total)}</b></span></div>
  </section>`;
}

export function telaContas(p: Projeto, hoje: DataISO, filtro: FiltroContas, busca: string, categoria = ''): Bruto {
  const seg = (f: FiltroContas, rotulo: string) =>
    h`<button class="seg-b ${filtro === f ? 'on' : ''}" data-acao="filtro" data-valor="${f}" aria-pressed="${filtro === f}">${rotulo}</button>`;
  return h`<header class="title"><h1>Contas</h1></header>
  <div class="seg" role="group" aria-label="Filtro">${seg('apagar', 'A pagar')}${seg('pagas', 'Pagas')}${seg('todas', 'Todas')}</div>
  <input class="busca" id="busca" type="search" placeholder="Buscar fornecedor, descrição, categoria…" value="${busca}" aria-label="Buscar" autocomplete="off">
  <label class="cat-filtro"><span>Categoria</span><select id="categoria-contas">
    <option value="">Todas as categorias</option>
    ${categoriasComContas(p, hoje).map((c) => h`<option value="${c}" ${c === categoria ? bruto('selected') : ''}>${c}</option>`)}
  </select></label>
  <div id="lista-contas" aria-live="polite">${blocoContas(p, hoje, filtro, busca, categoria)}</div>`;
}

/** Só a lista (redesenhada a cada letra da busca sem fechar o teclado). */
export function blocoContas(p: Projeto, hoje: DataISO, filtro: FiltroContas, busca: string, categoria = ''): Bruto {
  const lista = listarContas(p, hoje, filtro, busca, categoria);
  const total = lista.reduce((s, t) => s + t.valor, 0);
  const grupos = new Map<string, Titulo[]>();
  for (const t of lista) {
    const d = statusDo(t, hoje) === 'Pago' ? t.pagamento!.data : t.vencimento;
    const k = statusDo(t, hoje) === 'Atrasado' ? 'Atrasadas' : rotuloDia(d, hoje);
    grupos.set(k, [...(grupos.get(k) ?? []), t]);
  }
  return h`${cartaoSoma(p, hoje, busca, categoria)}<p class="contagem">${lista.length} conta${lista.length === 1 ? '' : 's'} · ${reais(total)}</p>
  ${
    lista.length === 0
      ? h`<p class="note centro">${busca ? 'Nada encontrado.' : categoria && filtro === 'apagar' ? 'Nada a pagar nesta categoria. Toque em Pagas para ver a lista.' : filtro === 'apagar' ? 'Nenhuma conta em aberto. 🎉' : 'Nenhuma conta.'}</p>`
      : [...grupos.entries()].map(
          ([dia, ts]) => h`<h2 class="day ${dia === 'Atrasadas' ? 'atrasada' : ''}">${dia}</h2>
      <ul class="card lista">${ts.map((t) => itemConta(t, hoje))}</ul>`,
        )
  }`;
}

function itemConta(t: Titulo, hoje: DataISO): Bruto {
  const st = statusDo(t, hoje);
  const parcela = t.totalParcelas > 1 ? ` · ${t.numero}/${t.totalParcelas}` : '';
  const situacao =
    st === 'Pago'
      ? `pago ${dataCurta(t.pagamento!.data)}${t.pagamento!.banco ? ` · ${t.pagamento!.banco}` : ''}`
      : t.vencimento
        ? `${st === 'Atrasado' ? 'venceu' : 'vence'} ${dataCurta(t.vencimento)}`
        : 'sem vencimento';
  return h`<li><button class="item item-b" data-acao="abrir" data-chave="${t.chave}">
    <span class="t"><b>${t.fornecedor || t.descricao}</b><span>${t.descricao}${parcela}${t.estimado ? ' · estimado' : ''}</span></span>
    <span class="v">${reais(t.valor)}<span class="${st === 'Atrasado' ? 'atrasada' : st === 'Pago' ? 'pago' : ''}">${situacao}</span></span>
  </button></li>`;
}

/** Origens que podem ser escolhidas ao pagar (sem "A definir"). */
export function origensDePagamento(): string[] {
  return Object.values(ORIGENS).filter((o) => o !== ORIGENS.aDefinir);
}

export function painelConta(p: Projeto, t: Titulo, hoje: DataISO, erro?: string): Bruto {
  const st = statusDo(t, hoje);
  const origemSugerida = t.pagamento?.origem ?? (t.origem !== ORIGENS.aDefinir ? t.origem : '');
  const linha = (rotulo: string, valor: string | undefined) =>
    valor ? h`<div class="dado"><span>${rotulo}</span><b>${valor}</b></div>` : '';
  const lanc = t.lancamentoId ? p.lancamentos.find((l) => l.id === t.lancamentoId) : undefined;

  return h`<div class="sheet-dim" data-acao="fechar"></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
    <div class="grab" aria-hidden="true"></div>
    <div class="row"><h2 id="sheet-t" class="sheet-titulo">${t.fornecedor || t.descricao}</h2><button class="fechar" data-acao="fechar" aria-label="Fechar">✕</button></div>
    <p class="sub">${t.descricao}${t.totalParcelas > 1 ? ` · parcela ${t.numero} de ${t.totalParcelas}` : ''}</p>
    <div class="big">${reais(t.valor)}</div>
    ${t.estimado ? h`<p class="note">Valor estimado pelo app. Ao pagar, informe o valor cobrado.</p>` : ''}
    <div class="dados">
      ${linha('Vencimento', t.vencimento ? dataCurta(t.vencimento) + '/' + t.vencimento.slice(2, 4) : 'sem data')}
      ${linha('Categoria', t.categoria)}${linha('Etapa', t.etapa)}${linha('Forma', t.forma)}
      ${linha('Quem paga (previsto)', t.origem)}
      ${linha('Observações', lanc?.observacoes)}
    </div>
    ${erro ? h`<div class="alert a-problema" role="alert"><span class="e" aria-hidden="true">⛔</span><span>${erro}</span></div>` : ''}
    ${
      t.descontadaNaLiberacao
        ? h`<div class="alert a-ok"><span class="e" aria-hidden="true">✓</span><span><b>Descontada pela CAIXA em ${dataCurta(t.pagamento!.data)}/${t.pagamento!.data.slice(2, 4)}</b>, no dia da liberação. Não precisa pagar.</span></div>
           <form id="form-valor-tao" data-chave="${t.chave}" novalidate>
             <label class="field"><span>Se o extrato mostrar outro valor, corrija (R$)</span><input name="valor" inputmode="decimal" value="${centavosParaReais(t.valor).toFixed(2).replace('.', ',')}"></label>
             <button class="btn sec" type="submit">Corrigir valor da TAO</button>
           </form>`
        : st === 'Pago'
        ? h`<div class="alert a-ok"><span class="e" aria-hidden="true">✓</span><span><b>Pago em ${dataCurta(t.pagamento!.data)}/${t.pagamento!.data.slice(2, 4)}</b>${t.pagamento!.banco ? ` · ${t.pagamento!.banco}` : ''}${t.pagamento!.origem ? ` · ${t.pagamento!.origem}` : ''}</span></div>
           <button class="btn sec" data-acao="desfazer" data-chave="${t.chave}">Desfazer pagamento</button>`
        : h`<form id="form-pagar" data-chave="${t.chave}" novalidate>
      <h3 class="rot">Pagar</h3>
      <label class="field"><span>Dia do pagamento</span><input type="date" name="data" value="${hoje}" required></label>
      ${t.automatico ? h`<label class="field"><span>Valor cobrado (R$)</span><input name="valor" inputmode="decimal" value="${centavosParaReais(t.valor).toFixed(2).replace('.', ',')}"></label>` : ''}
      <fieldset class="field"><legend>Banco</legend><div class="chips">${p.bancos.map(
        (b, i) => h`<label class="chip"><input type="radio" name="banco" value="${b}" ${i === p.bancos.length - 1 && p.bancos.length === 1 ? bruto('checked') : ''}><span>${b}</span></label>`,
      )}<label class="chip"><input type="radio" name="banco" value="__outro" ${p.bancos.length === 0 ? bruto('checked') : ''}><span>+ outro</span></label></div>
      <input name="bancoNovo" class="mt" placeholder="Nome do banco (ex.: Nubank)" autocomplete="off" aria-label="Nome do banco novo"></fieldset>
      <fieldset class="field"><legend>De onde saiu o dinheiro</legend><div class="chips">${origensDePagamento().map(
        (o) => h`<label class="chip"><input type="radio" name="origem" value="${o}" ${o === origemSugerida ? bruto('checked') : ''}><span>${o}</span></label>`,
      )}</div></fieldset>
      <button class="btn" type="submit">Confirmar pagamento</button>
    </form>`
    }
    ${
      lanc
        ? h`<button class="btn sec" data-acao="editar-gasto" data-id="${lanc.id}" data-parcela="${String(t.numero)}">Editar gasto</button>
           <button class="btn perigo" data-acao="excluir" data-id="${lanc.id}">Excluir lançamento${lanc.parcelas.length > 1 ? ` (todas as ${lanc.parcelas.length} parcelas)` : ''}</button>`
        : h`<p class="note">Conta gerada pelo app a partir do cronograma da CAIXA.</p>`
    }
  </div>`;
}
