/** Aba CAIXA: liberações, etapas, checklist da vistoria e juros de obra. */
import { centavosParaReais, formatarPercentual as pct, formatarReais as reais, type DataISO, type Projeto } from '../dominio';
import { bruto, h, type Bruto } from './html';
import { dataCurta } from './painel';
import type { EtapaVista, PainelCaixa } from './painel-caixa';

const classeTom = { ok: 'p-ok', atencao: 'p-warn', problema: 'p-bad', info: 'p-info' } as const;
const dataLonga = (d: DataISO) => `${dataCurta(d)}/${d.slice(2, 4)}`;
const largura = (f: number) => (Math.max(0, Math.min(1, f)) * 100).toFixed(2);
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesCurto = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;

export function telaCaixa(c: PainelCaixa): Bruto {
  return h`<header class="title"><h1>CAIXA</h1><small>${c.proxima?.dataPLS ? `PLS de ${dataCurta(c.proxima.dataPLS)}` : ''}</small></header>

  <section class="card" aria-labelledby="t-lib">
    <h2 id="t-lib">Liberações (financiamento + FGTS)</h2>
    <div class="row"><span class="sub">Recebido</span><b>${reais(c.recebido)} de ${reais(c.total)}</b></div>
    <div class="track mt" role="img" aria-label="Liberado: ${pct(c.total ? c.liberado / c.total : 0)}"><div class="fill f-caixa" data-largura="${largura(c.total ? c.liberado / c.total : 0)}"></div></div>
    <div class="dados mt">
      <div class="dado"><span>Líquido já recebido (sem a TAO)</span><b>${reais(c.liquidoRecebido)}</b></div>
      <div class="dado"><span>Líquido total das 7 etapas</span><b>${reais(c.liquidoTotal)}</b></div>
    </div>
    <p class="note">A CAIXA desconta a TAO (${c.regraTao}) no mesmo dia em que libera o dinheiro.</p>
    <div class="two">
      <div class="mini"><span>Financiamento</span><b>${reais(c.financiamento)}</b></div>
      <div class="mini"><span>FGTS</span><b>${reais(c.fgts)}</b></div>
    </div>
  </section>

  <h2 class="day">Etapas da obra</h2>
  <ul class="card lista">${c.etapas.map(itemEtapa)}</ul>
  ${c.andamento ? cardAndamento(c.andamento) : ''}

  ${
    c.proxima
      ? h`<section class="card" aria-labelledby="t-check">
    <h2 id="t-check">Checklist da vistoria · ${c.proxima.nome}</h2>
    <ul class="lista">${c.checklist.map(
      (it, i) => h`<li class="item"><label class="check"><input type="checkbox" data-check="${c.proxima!.numero}:${i}" ${it.feito ? bruto('checked') : ''}><span class="t ${it.feito ? 'feito' : ''}">${it.texto}</span></label><button class="x" data-acao="remover-item" data-etapa="${c.proxima!.numero}" data-indice="${i}" aria-label="Remover item: ${it.texto}">✕</button></li>`,
    )}</ul>
    <form id="form-check" class="linha-add" data-etapa="${c.proxima.numero}" autocomplete="off">
      <input name="texto" placeholder="Adicionar item…" maxlength="200" aria-label="Novo item do checklist"><button class="btn-mini" type="submit">Adicionar</button>
    </form>
  </section>`
      : ''
  }

  <section class="card" aria-labelledby="t-juros">
    <div class="row"><h2 id="t-juros">Juros de obra (cobrados dia 10)</h2></div>
    ${
      c.juros.length
        ? h`<ul class="juros">${c.juros.map(
            (j) => h`<li><span class="m">${mesCurto(j.mes)}</span><span class="jt"><span class="jf ${j.real ? 'real' : 'est'}" data-largura="${largura(c.jurosMaior ? j.valor / c.jurosMaior : 0)}"></span></span><span class="jv">${reais(j.valor)}<small>${j.pago ? 'pago' : j.real ? 'real' : 'estimado'}</small></span></li>`,
          )}</ul>
    <p class="note">Barra cheia = valor real · listrada = estimativa. Total até o fim da obra: <b>${reais(c.jurosTotal)}</b>. Ao pagar o boleto (em Contas), informe o valor cobrado.</p>`
        : h`<p class="note">Sem juros de obra cadastrados.</p>`
    }
  </section>`;
}

function itemEtapa(e: EtapaVista): Bruto {
  const detalhe =
    e.situacao === 'liberada'
      ? `${dataLonga(e.dataCredito!)} · medido ${pct(e.percentualMedido!, 2)} · ${reais(e.recebido!)} − TAO ${reais(e.tao)} = líquido ${reais(e.liquido)}`
      : e.situacao === 'aguardando'
        ? `PLS ${e.dataPLS ? dataLonga(e.dataPLS) : ''} · medido ${pct(e.percentualMedido!, 2)} · ≈ ${reais(e.valor)} − TAO ${reais(e.tao)} = líquido ≈ ${reais(e.liquido)}`
        : `${dataLonga(e.dataPrevista)} · meta ${pct(e.percentualMeta, 0)} · ≈ ${reais(e.valor)} − TAO ${reais(e.tao)} = líquido ≈ ${reais(e.liquido)}`;
  return h`<li><button class="item item-b" data-acao="etapa" data-numero="${e.numero}">
    <span class="dot d-${e.tom}" aria-hidden="true">${e.situacao === 'liberada' ? '✓' : e.numero}</span>
    <span class="t quebra"><b>${e.nome}</b><span>${detalhe}</span></span>
    <span class="pill ${classeTom[e.tom]}">${e.situacao === 'liberada' ? 'Liberada' : e.situacao === 'aguardando' ? 'Aguardando' : e.rotulo}</span>
  </button></li>`;
}

export function painelEtapa(p: Projeto, e: EtapaVista, anteriorPendente: string | undefined, medidoAntes: number, hoje: DataISO, erro?: string): Bruto {
  return h`<div class="sheet-dim" data-acao="fechar"></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
    <div class="grab" aria-hidden="true"></div>
    <div class="row"><h2 id="sheet-t" class="sheet-titulo">${e.nome}</h2><button class="fechar" data-acao="fechar" aria-label="Fechar">✕</button></div>
    <p class="sub">${e.rotulo}</p>
    <div class="big">${reais(e.recebido ?? e.valor)}</div>
    <div class="dados">
      <div class="dado"><span>Meta da etapa</span><b>${pct(e.percentualMeta, 0)}</b></div>
      <div class="dado"><span>Data prevista</span><b>${dataLonga(e.dataPrevista)}</b></div>
      ${e.percentualMedido !== undefined ? h`<div class="dado"><span>Medido nesta etapa</span><b>${pct(e.percentualMedido, 2)} (acumulado ${pct(e.acumulado, 2)})</b></div>` : ''}
      ${e.dataPLS ? h`<div class="dado"><span>Data da PLS</span><b>${dataLonga(e.dataPLS)}</b></div>` : ''}
      ${e.dataCredito ? h`<div class="dado"><span>Crédito na conta</span><b>${dataLonga(e.dataCredito)}</b></div>` : ''}
      <div class="dado"><span>Liberação ${e.recebido !== undefined ? '' : '(prevista)'}</span><b>${reais(e.recebido ?? e.valor)}</b></div>
      <div class="dado"><span>TAO (${pct(p.caixa.taoPercentual, 1)}${p.caixa.taoSobreFinanciamento ? ' do financiamento' : ''}) · descontada no dia</span><b>− ${reais(e.tao)}</b></div>
      <div class="dado"><span><b>Líquido na conta</b></span><b>${reais(e.liquido)}</b></div>
    </div>
    ${erro ? h`<div class="alert a-problema" role="alert"><span class="e" aria-hidden="true">⛔</span><span>${erro}</span></div>` : ''}
    ${
      e.situacao === 'liberada'
        ? h`<button class="btn sec" data-acao="desfazer-etapa" data-numero="${e.numero}">Desfazer crédito</button>`
        : e.situacao === 'aguardando'
          ? h`<form id="form-credito" data-numero="${e.numero}" novalidate>
        <h3 class="rot">Dinheiro caiu na conta</h3>
        <label class="field"><span>Data do crédito</span><input type="date" name="data" value="${hoje}"></label>
        <p class="note">Informe o valor liberado <b>antes</b> do desconto da TAO. O app desconta a TAO no mesmo dia.</p>
        <label class="field"><span>Valor liberado (R$)</span><input name="valor" inputmode="decimal" value="${centavosParaReais(e.valor).toFixed(2).replace('.', ',')}"></label>
        <button class="btn" type="submit">Registrar crédito</button>
      </form>
      <button class="btn sec" data-acao="desfazer-etapa" data-numero="${e.numero}">Desfazer medição</button>`
          : anteriorPendente
            ? h`<p class="note">Registre antes a medição da ${anteriorPendente}.</p>`
            : h`<form id="form-medicao" data-numero="${e.numero}" novalidate>
        <h3 class="rot">Saiu a PLS</h3>
        <label class="field"><span>Data da PLS</span><input type="date" name="data" value="${hoje}"></label>
        <label class="field"><span>% da obra executada (acumulado, como está na PLS)</span><input name="acumulado" inputmode="decimal" placeholder="ex.: ${pct(e.acumulado, 2).replace('%', '')}"></label>
        <p class="note" id="previa-medicao">Já medido antes: ${pct(medidoAntes, 2)}.</p>
        <button class="btn" type="submit">Registrar medição</button>
      </form>`
    }
    ${
      e.situacao !== 'liberada'
        ? h`<form id="form-data-prevista" data-numero="${e.numero}" class="mt" novalidate>
      <label class="field"><span>Mudar a data prevista da medição</span><input type="date" name="data" value="${e.dataPrevista}"></label>
      <button class="btn sec" type="submit">Salvar data prevista</button>
    </form>`
        : ''
    }
  </div>`;
}

/** Card "Andamento da obra": estimativa entre as PLS, comparada com a meta da próxima medição. */
function cardAndamento(a: NonNullable<PainelCaixa['andamento']>): Bruto {
  const s = a.situacao;
  const quando = s.diasAte > 1 ? `em ${s.diasAte} dias` : s.diasAte === 1 ? 'amanhã' : s.diasAte === 0 ? 'hoje' : `atrasada há ${-s.diasAte} dias`;
  const faltam = Math.max(0, s.meta - s.atual);
  const mensagem =
    s.situacao === 'risco'
      ? h`<div class="alert a-atencao"><span class="e" aria-hidden="true">⚠️</span><span>Faltam ${(faltam * 100).toFixed(1).replace('.', ',')} pontos até a meta.${
          s.previsto !== undefined ? ` No ritmo das últimas semanas, a obra chega a cerca de ${pct(s.previsto)} em ${dataCurta(s.dataPrevista)}.` : ''
        } Converse com o engenheiro: liberação atrasada é dinheiro atrasado e mais juros.</span></div>`
      : s.situacao === 'sem-estimativa'
        ? h`<div class="alert a-info"><span class="e" aria-hidden="true">ℹ️</span><span>Informe quanto da obra está pronto hoje. Atualize uma vez por semana para o app avisar se a meta está em risco.</span></div>`
        : s.atual + 1e-9 >= s.meta
          ? h`<div class="alert a-ok"><span class="e" aria-hidden="true">✅</span><span>A obra já alcançou a meta da próxima medição.</span></div>`
          : s.previsto !== undefined
            ? h`<div class="alert a-ok"><span class="e" aria-hidden="true">✅</span><span>No ritmo atual, a obra chega a cerca de ${pct(s.previsto)} em ${dataCurta(s.dataPrevista)}: dentro da meta.</span></div>`
            : '';
  return h`<section class="card" aria-labelledby="t-and">
    <h2 id="t-and">Andamento da obra · ${s.etapa}</h2>
    <div class="row"><span class="sub">Meta acumulada da próxima PLS</span><b>${pct(s.meta)}</b></div>
    <div class="row"><span class="sub">Medição prevista</span><b>${dataLonga(s.dataPrevista)} (${quando})</b></div>
    <div class="row"><span class="sub">Andamento atual</span><b>${pct(s.atual)}</b></div>
    <p class="note">${
      s.fonte === 'estimativa' && s.atualEm ? `Sua estimativa de ${dataCurta(s.atualEm)}.` : 'Última medição da CAIXA (ainda sem estimativa sua depois dela).'
    }</p>
    ${mensagem}
    <form id="form-andamento" class="linha-add" autocomplete="off">
      <input name="percentual" inputmode="decimal" placeholder="% pronto hoje (ex.: 28)" aria-label="Quanto da obra está pronto hoje, em %"><button class="btn-mini" type="submit">Salvar</button>
    </form>
    <p class="note">Sua estimativa ou a do engenheiro, em % da obra inteira (acumulado, como na PLS).</p>
  </section>`;
}
