/** Telas em HTML (só montagem visual; os números vêm de painel.ts e da importação). */
import { formatarPercentual, formatarReais as reais, type Centavos, type DataISO } from '../dominio';
import type { RelatorioImportacao } from '../importacao/planilha211';
import { bruto, h, type Bruto } from './html';
import { dataCurta, type Painel, type Tom } from './painel';
import { ACEITA_BACKUP, cartaoSeguranca, type InfoSeguranca } from './telas-seguranca';

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function dataTitulo(d: DataISO): string {
  const [a, m, dia] = d.split('-').map(Number) as [number, number, number];
  const sem = DIAS[new Date(Date.UTC(a, m - 1, dia)).getUTCDay()];
  return `${sem}, ${dia} ${MESES[m - 1]}`;
}

function quando(venc: DataISO, hoje: DataISO): string {
  const dias = Math.round((Date.parse(venc) - Date.parse(hoje)) / 86_400_000);
  if (dias < 0) return `venceu há ${-dias} dia${dias === -1 ? '' : 's'}`;
  if (dias === 0) return 'vence hoje';
  if (dias === 1) return 'amanhã';
  return dataCurta(venc);
}

const classeTom: Record<Tom, string> = { ok: 'p-ok', atencao: 'p-warn', problema: 'p-bad', info: 'p-info' };
const iconeTom: Record<Tom, string> = { ok: '✓', atencao: '⚠️', problema: '⛔', info: '🏦' };

const pct = (f: number) => (f * 100).toFixed(2);

export type Aba = 'inicio' | 'contas' | 'novo' | 'caixa' | 'mais';

export function barraDeAbas(ativa: Aba): Bruto {
  const aba = (id: Aba, icone: string, rotulo: string) =>
    h`<button class="tab ${ativa === id ? 'on' : ''}" data-acao="${id}" ${ativa === id ? bruto('aria-current="page"') : ''}><span class="i" aria-hidden="true">${icone}</span>${rotulo}</button>`;
  return h`<nav class="tabbar" aria-label="Navegação">
    ${aba('inicio', '🏠', 'Início')}
    ${aba('contas', '📋', 'Contas')}
    <button class="tab" data-acao="novo" aria-label="Lançar gasto"><span class="plus" aria-hidden="true">+</span></button>
    ${aba('caixa', '🏦', 'CAIXA')}
    ${aba('mais', '☰', 'Mais')}
  </nav>`;
}

export function telaInicio(p: Painel, lembrete?: string, alertaSenha?: string, guia?: Bruto, casa?: Bruto): Bruto {
  const r = p.resumo;
  const b = p.barras;
  const avisoGasto =
    b.orcamentoPago > b.obraExecutada + 0.03
      ? 'Você pagou mais do que a obra andou. É normal comprar material antes da etapa, mas fique de olho.'
      : b.orcamentoPago + 0.03 < b.obraExecutada
        ? 'A obra andou mais do que você pagou até agora.'
        : 'O que você pagou acompanha o andamento da obra.';

  return h`<header class="title"><h1>Minha obra</h1><small>${dataTitulo(p.hoje)}</small></header>
  ${
    alertaSenha
      ? h`<section class="card"><div class="alert a-problema" role="alert"><span class="e" aria-hidden="true">🔐</span><span>${alertaSenha}</span></div></section>`
      : ''
  }

  <section class="card" aria-labelledby="t-obra">
    <div class="row"><h2 id="t-obra">Obra × dinheiro</h2><span class="pill ${classeTom[p.situacaoObra.tom]}">${p.situacaoObra.texto}</span></div>
    ${barra('🏗️ Obra executada (medição CAIXA)', b.obraExecutada, 'obra', b.previstoParaHoje)}
    ${barra('🏦 Dinheiro liberado pela CAIXA', b.liberadoCaixa, 'caixa')}
    ${barra('💸 Orçamento já pago', b.orcamentoPago, 'pago', undefined, b.orcamentoComprometido)}
    <div class="legend"><span><i class="lg-marca"></i>previsto para hoje (${formatarPercentual(b.previstoParaHoje, 0)})</span><span><i class="lg-comp"></i>já comprometido: ${formatarPercentual(b.orcamentoComprometido)}</span></div>
    <p class="note">${avisoGasto}</p>
    <button class="btn sec" data-acao="saude">Ver saúde da obra</button>
  </section>
  ${casa ?? ''}
  ${guia ?? ''}

  <section class="card" aria-labelledby="t-din">
    <h2 id="t-din">Dinheiro</h2>
    <span class="sub">Saldo em caixa hoje</span>
    <div class="big ${r.saldoAtual < 0 ? 'neg' : ''}">${reais(r.saldoAtual)}</div>
    <div class="two">
      <div class="mini"><span>A pagar (tudo em aberto)</span><b>${reais(r.aPagar)}</b></div>
      <div class="mini"><span>CAIXA ainda vai liberar</span><b>${reais(r.saldoALiberar)}</b></div>
    </div>
    <div class="alert ${r.saldoProjetado >= 0 ? 'a-ok' : 'a-bad'}"><span class="e" aria-hidden="true">${r.saldoProjetado >= 0 ? '👍' : '⚠️'}</span><span>${
      r.saldoProjetado >= 0
        ? h`Depois de pagar tudo e receber as liberações previstas, sobra <b>${reais(r.saldoProjetado)}</b>.`
        : h`Depois de pagar tudo e receber as liberações previstas, <b>faltam ${reais(-r.saldoProjetado)}</b>.`
    }</span></div>
  </section>

  <section class="card" aria-labelledby="t-prox">
    <div class="row"><h2 id="t-prox">Próximos 7 dias</h2>${
      p.proximas.length
        ? h`<span class="pill ${p.proximas.some((c) => c.atrasada) ? 'p-bad' : 'p-warn'}">${p.proximas.length} conta${p.proximas.length > 1 ? 's' : ''} · ${reais(p.proximasTotal)}</span>`
        : h`<span class="pill p-ok">Nada a pagar</span>`
    }</div>
    ${
      p.proximas.length
        ? h`<ul class="lista">${p.proximas.map(
            (c) => h`<li><button class="item item-b" data-acao="abrir" data-chave="${c.chave}"><span class="t"><b>${c.titulo}</b><span>${c.detalhe}</span></span><span class="v">${reais(c.valor)}<span class="${c.atrasada ? 'atrasada' : ''}">${quando(c.vencimento, p.hoje)}</span></span></button></li>`,
          )}</ul>`
        : h`<p class="note">Nenhuma conta vence nesta semana.</p>`
    }
  </section>

  ${
    p.avisos.length
      ? h`<section class="card" aria-labelledby="t-av"><h2 id="t-av">Atenção</h2>${p.avisos.map(
          (a) =>
            a.acao
              ? h`<button class="alert alert-b a-${a.tom}" data-acao="${a.acao}"><span class="e" aria-hidden="true">${iconeTom[a.tom]}</span><span><b>${a.titulo}.</b> ${a.texto}</span><span class="seta" aria-hidden="true">›</span></button>`
              : h`<div class="alert a-${a.tom}"><span class="e" aria-hidden="true">${iconeTom[a.tom]}</span><span><b>${a.titulo}.</b> ${a.texto}</span></div>`,
        )}</section>`
      : ''
  }
  ${
    lembrete
      ? h`<section class="card"><div class="alert a-atencao"><span class="e" aria-hidden="true">💾</span><span>${lembrete}</span></div><button class="btn sec espaco" data-acao="mais">Abrir Segurança e backup</button></section>`
      : ''
  }`;
}

export function barra(rotulo: string, valor: number, cor: string, marca?: number, comprometido?: number): Bruto {
  return h`<div class="bar"><div class="lbl"><span>${rotulo}</span><b>${formatarPercentual(valor)}</b></div>
    <div class="track" role="img" aria-label="${rotulo}: ${formatarPercentual(valor)}">${
      comprometido !== undefined ? h`<div class="fill f-${cor}-l" data-largura="${pct(comprometido)}"></div>` : ''
    }<div class="fill f-${cor} ${comprometido !== undefined ? 'sobre' : ''}" data-largura="${pct(valor)}"></div>${
      marca !== undefined ? h`<div class="mark" data-esquerda="${pct(marca)}"></div>` : ''
    }</div></div>`;
}

export function telaBoasVindas(erro?: string): Bruto {
  return h`<header class="title"><h1>Obra</h1></header>
  <section class="card">
    <h2>Vamos começar</h2>
    <p class="texto">Escolha a sua planilha <b>Controle de Projeto</b> (.xlsx). O app lê tudo, confere os totais e mostra um relatório antes de guardar.</p>
    <p class="texto sub">A planilha é lida aqui no iPhone. Nada é enviado para a internet, e o valor do lote não é lido.</p>
    ${erro ? h`<div class="alert a-problema" role="alert"><span class="e" aria-hidden="true">⛔</span><span>${erro}</span></div>` : ''}
    <label class="btn" for="arquivo">Escolher planilha</label>
    <input id="arquivo" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="oculto">
  </section>
  <section class="card">
    <h2>Já usava o app?</h2>
    <p class="texto">Em um iPhone novo, restaure o arquivo de backup. Vai pedir a sua senha.</p>
    <label class="btn sec" for="arquivo-backup">Restaurar um backup</label>
    <input id="arquivo-backup" type="file" accept="${ACEITA_BACKUP}" class="oculto">
  </section>`;
}

export function telaCarregando(texto: string): Bruto {
  return h`<div class="carregando" role="status"><div class="spin" aria-hidden="true"></div>${texto}</div>`;
}

export function telaRelatorio(rel: RelatorioImportacao, desmarcados: ReadonlySet<string>): Bruto {
  return h`<header class="title"><h1>Entrou tudo?</h1></header>
  <section class="card">
    <div class="row"><h2>Conferência com a planilha</h2><span class="pill ${rel.tudoCerto ? 'p-ok' : 'p-bad'}">${rel.tudoCerto ? '✓ Tudo bate' : 'Diferenças'}</span></div>
    ${rel.hojeDaPlanilha ? h`<p class="note">Comparado com os totais da planilha em ${dataCurta(rel.hojeDaPlanilha)}.</p>` : ''}
    <ul class="lista">${rel.conferencias.map(
      (c) => h`<li class="item"><div class="t"><b>${c.ok ? '✓' : '✗'} ${c.item}</b>${c.ok ? '' : h`<span class="atrasada">Planilha: ${reais(c.planilha)}</span>`}</div><div class="v">${reais(c.app)}</div></li>`,
    )}</ul>
  </section>
  <section class="card">
    <h2>O que foi lido</h2>
    <div class="two">
      <div class="mini"><span>Linhas de contas</span><b>${rel.linhasDeContas}</b></div>
      <div class="mini"><span>Lançamentos no app</span><b>${rel.lancamentos}</b></div>
      <div class="mini"><span>Entradas de dinheiro</span><b>${rel.entradas}</b></div>
      <div class="mini"><span>Etapas da CAIXA</span><b>${rel.etapas}</b></div>
    </div>
    <p class="note">${rel.linhasAutomaticas} linhas de TAO e juros não viraram lançamento: o app calcula essas contas sozinho.</p>
  </section>
  ${
    rel.grupos.length
      ? h`<section class="card">
    <h2>Compras parceladas</h2>
    <p class="note">Estas linhas viram uma compra só, com as parcelas dentro. Desmarque se alguma deve continuar separada.</p>
    <ul class="lista">${rel.grupos.map(
      (g) => h`<li class="item"><label class="check"><input type="checkbox" data-grupo="${g.id}" ${desmarcados.has(g.id) ? '' : bruto('checked')}><span class="t"><b>${g.fornecedor}</b><span>${g.descricao} · ${g.quantidade} parcelas</span></span><span class="v">${reais(g.total)}</span></label></li>`,
    )}</ul>
  </section>`
      : ''
  }
  ${
    rel.avisos.length
      ? h`<section class="card"><h2>Avisos</h2>${rel.avisos.map((a) => h`<div class="alert a-atencao"><span class="e" aria-hidden="true">⚠️</span><span>${a}</span></div>`)}</section>`
      : ''
  }
  <button class="btn" data-acao="confirmar-importacao">Guardar no iPhone</button>
  <button class="btn sec" data-acao="inicio">Cancelar</button>`;
}

export function telaMais(seg: InfoSeguranca, gaveta?: { total: Centavos }): Bruto {
  return h`<header class="title"><h1>Mais</h1></header>
  <section class="card">
    <h2>Acompanhar</h2>
    <button class="btn" data-acao="saude">Saúde da obra</button>
    <button class="btn sec" data-acao="guia">📋 Guia da obra: o que conferir</button>
    <button class="btn sec" data-acao="casa">🏡 Desenho da casa</button>
    <button class="btn sec" data-acao="entradas">Dinheiro que entrou / acertar saldo</button>
    ${gaveta ? h`<button class="btn sec" data-acao="gaveta">🧱 Etapa 2 (adiantado) · ${reais(gaveta.total)}</button>` : ''}
  </section>
  ${cartaoSeguranca(seg)}
  <section class="card">
    <h2>Excel</h2>
    <p class="texto">Gera uma planilha no formato da sua 2.x, com as fórmulas funcionando. O valor do lote não vai junto.</p>
    <div class="alert a-atencao"><span class="e" aria-hidden="true">🔓</span><span><b>A planilha sai sem senha.</b> Quem tiver o arquivo vê todos os seus gastos. Guarde em "Arquivos" ou no iCloud Drive e evite mandar por WhatsApp ou e-mail.</span></div>
    <button class="btn" data-acao="exportar">Exportar para Excel</button>
    <p class="note">No iPhone, escolha "Salvar em Arquivos".</p>
  </section>
  <section class="card">
    <h2>Importar</h2>
    <p class="texto">Importar de novo <b>substitui</b> todos os dados do app pelos da planilha.</p>
    <label class="btn sec" for="arquivo">Importar planilha de novo</label>
    <input id="arquivo" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="oculto">
  </section>
  <p class="note centro">Os dados ficam só neste iPhone. Nada é enviado para a internet.</p>`;
}
