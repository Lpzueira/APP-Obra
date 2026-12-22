/** Etapa 8: Saúde da obra, entradas de dinheiro (e acerto de saldo) e editar gasto. */
import {
  ORIGENS, calcularResumo, centavosParaReais, entradasOrdenadas, formatarReais as reais, statusDo, titulosDoProjeto,
  type DataISO, type Entrada, type Lancamento, type Projeto, type SaudeObra, type TomSaude,
} from '../dominio';
import { bruto, h, type Bruto } from './html';
import { dataCurta } from './painel';
import { barra } from './telas';
import { origensDePagamento } from './telas-contas';

const pill: Record<TomSaude, [string, string]> = {
  ok: ['p-ok', '✓ Bem'],
  atencao: ['p-warn', '⚠️ Atenção'],
  problema: ['p-bad', '⛔ Cuidado'],
  info: ['p-info', 'Aguardando'],
};
const etiqueta = (t: TomSaude) => h`<span class="pill ${pill[t][0]}">${pill[t][1]}</span>`;
const dataLonga = (d: DataISO) => `${dataCurta(d)}/${d.slice(2, 4)}`;
const pctTxt = (f: number) => `${(f * 100).toFixed(0)}%`;
const erroHtml = (erro?: string) =>
  erro ? h`<div class="alert a-problema" role="alert"><span class="e" aria-hidden="true">⛔</span><span>${erro}</span></div>` : '';
const valorCampo = (c: number) => centavosParaReais(c).toFixed(2).replace('.', ',');

function cartao(titulo: string, tom: TomSaude, corpo: Bruto | string, destaque?: string): Bruto {
  return h`<section class="card">
    <div class="row"><h2>${titulo}</h2>${etiqueta(tom)}</div>
    ${destaque ? h`<div class="big">${destaque}</div>` : ''}
    ${typeof corpo === 'string' ? h`<p class="texto">${corpo}</p>` : corpo}
  </section>`;
}

// ------------------------------------------------------------------ Saúde da obra

export function telaSaude(s: SaudeObra): Bruto {
  const ordemTom: TomSaude[] = ['problema', 'atencao', 'ok', 'info'];
  const tons = [...s.categorias.map((c) => c.tom), s.custoPorReal.tom, s.projecao.tom, s.prazo.tom, s.caixa.tom, s.ritmo.tom];
  const pior = ordemTom.find((t) => tons.includes(t)) ?? 'info';
  const resumo =
    pior === 'problema' ? 'Há pontos que pedem cuidado.' : pior === 'atencao' ? 'Alguns pontos merecem atenção.' : 'O gasto acompanha a obra.';

  return h`<header class="title"><h1>Saúde da obra</h1><small>Teto ${reais(s.teto)} · obra em ${pctTxt(s.avanco)}${s.dataMedicao ? ` (PLS de ${dataLonga(s.dataMedicao)})` : ''}</small></header>

  <section class="card">
    <div class="row"><h2>Resumo</h2>${etiqueta(pior)}</div>
    <p class="texto">${resumo}</p>
    <div class="dados">
      <div class="dado"><span>Obra feita (medição × teto)</span><b>${reais(s.executado)}</b></div>
      <div class="dado"><span>Pago em construção</span><b>${reais(s.pagoConstrucao)}</b></div>
      <div class="dado"><span>Comprometido em construção</span><b>${reais(s.comprometidoConstrucao)}</b></div>
    </div>
  </section>

  <section class="card">
    <h2>Gasto × andamento da obra</h2>
    <p class="note">Barra escura: já pago. Barra clara: comprometido. Traço: quanto a obra andou (${pctTxt(s.avanco)}).</p>
    ${s.categorias.map(
      (c) => h`<div class="saude-cat">
        ${barra(`${c.nome} · ${reais(c.pago)} de ${reais(c.orcado)}`, c.consumoPago, c.tom === 'ok' ? 'obra' : 'pago', s.avanco, c.consumoComprometido)}
        <div class="row"><p class="note">${c.texto}</p>${etiqueta(c.tom)}</div>
      </div>`,
    )}
  </section>

  ${cartao(
    'Quanto custou cada R$ 1,00 de obra',
    s.custoPorReal.tom,
    s.custoPorReal.texto,
    s.custoPorReal.valor !== undefined ? `R$ ${s.custoPorReal.valor.toFixed(2).replace('.', ',')}` : undefined,
  )}
  ${cartao('Custo final projetado', s.projecao.tom, s.projecao.texto, s.projecao.valor !== undefined ? reais(s.projecao.valor) : undefined)}
  ${cartao('Prazo', s.prazo.tom, s.prazo.texto)}
  ${cartao(
    'Fôlego do caixa',
    s.caixa.tom,
    h`<p class="texto">${s.caixa.texto}</p>${
      s.caixa.proximaLiberacao
        ? h`<p class="note">Até a próxima liberação prevista (${dataLonga(s.caixa.proximaLiberacao)}) vencem ${reais(s.caixa.contasAteLiberacao)} em contas.</p>`
        : ''
    }`,
  )}
  ${cartao('Ritmo de gasto', s.ritmo.tom, s.ritmo.texto)}
  <p class="note centro">Os indicadores usam só os gastos de construção (materiais, mão de obra e equipamentos).</p>`;
}

// ------------------------------------------------------------------ entradas de dinheiro

function camposEntrada(e: Partial<Entrada>, hoje: DataISO): Bruto {
  const origem = e.origem ?? ORIGENS.proprio;
  return h`<label class="field"><span>Descrição</span><input name="descricao" value="${e.descricao ?? ''}" placeholder="ex.: Depósito do salário" maxlength="120" required></label>
    <label class="field grande"><span>Valor (R$)</span><input name="valor" inputmode="decimal" value="${e.valor !== undefined ? valorCampo(e.valor) : ''}" placeholder="0,00" required></label>
    <label class="field"><span>Data</span><input type="date" name="data" value="${e.data ?? hoje}" required></label>
    <fieldset class="field"><legend>De onde veio</legend><div class="chips">${origensDePagamento().map(
      (o) => h`<label class="chip"><input type="radio" name="origem" value="${o}" ${o === origem ? bruto('checked') : ''}><span>${o}</span></label>`,
    )}</div></fieldset>
    <fieldset class="field"><legend>Situação</legend><div class="chips">
      <label class="chip"><input type="radio" name="recebida" value="sim" ${e.recebida !== false ? bruto('checked') : ''}><span>Já entrou</span></label>
      <label class="chip"><input type="radio" name="recebida" value="nao" ${e.recebida === false ? bruto('checked') : ''}><span>Vai entrar (previsto)</span></label>
    </div></fieldset>`;
}

export function telaEntradas(p: Projeto, hoje: DataISO, erro?: string, previaAjuste?: string): Bruto {
  const r = calcularResumo(p, hoje);
  const lista = entradasOrdenadas(p);
  return h`<header class="title"><h1>Dinheiro que entrou</h1></header>
  ${erro ? h`<section class="card">${erroHtml(erro)}</section>` : ''}

  <section class="card">
    <h2>Acertar saldo com o banco</h2>
    <p class="texto">Saldo no app hoje: <b>${reais(r.saldoAtual)}</b>. Se o banco mostra outro valor, digite-o: o app registra a diferença como "ajuste de saldo".</p>
    <form id="form-ajuste" novalidate>
      <label class="field"><span>Saldo no banco hoje (R$)</span><input name="saldo" inputmode="decimal" placeholder="0,00" required></label>
      <p class="note" id="previa-ajuste" aria-live="polite">${previaAjuste ?? ''}</p>
      <button class="btn" type="submit">Acertar saldo</button>
    </form>
  </section>

  <section class="card">
    <h2>Registrar entrada</h2>
    <p class="note">Aporte seu, ajuda de família, venda de algo… As liberações da CAIXA entram sozinhas pela aba CAIXA.</p>
    <form id="form-entrada" novalidate>${camposEntrada({}, hoje)}<button class="btn" type="submit">Salvar entrada</button></form>
  </section>

  <h2 class="day">Entradas lançadas</h2>
    ${
      lista.length
        ? h`<ul class="card lista">${lista.map(
            (e) => h`<li><button class="item item-b" data-acao="abrir-entrada" data-id="${e.id}">
              <div class="t"><b>${e.descricao}</b><span>${dataLonga(e.data)} · ${e.origem}${e.recebida ? '' : ' · previsto'}</span></div>
              <div class="v ${e.valor < 0 ? 'atrasada' : ''}">${reais(e.valor)}</div></button></li>`,
          )}</ul>`
        : h`<p class="note centro">Nenhuma entrada lançada ainda.</p>`
    }
  <button class="btn sec espaco" data-acao="mais">Voltar</button>`;
}

export function telaEditarEntrada(e: Entrada, hoje: DataISO, erro?: string): Bruto {
  return h`<header class="title"><h1>Editar entrada</h1></header>
  ${erro ? h`<section class="card">${erroHtml(erro)}</section>` : ''}
  <form id="form-editar-entrada" data-id="${e.id}" novalidate>${camposEntrada(e, hoje)}<button class="btn" type="submit">Salvar</button></form>
  <button class="btn perigo" data-acao="excluir-entrada" data-id="${e.id}">Excluir entrada</button>
  <button class="btn sec espaco" data-acao="entradas">Cancelar</button>`;
}

// ------------------------------------------------------------------ editar gasto

function lista(nome: string, rotulo: string, opcoes: readonly string[], atual: string): Bruto {
  const todas = opcoes.includes(atual) || !atual ? opcoes : [atual, ...opcoes];
  return h`<label class="field"><span>${rotulo}</span><select name="${nome}">${todas.map(
    (o) => h`<option value="${o}" ${o === atual ? bruto('selected') : ''}>${o}</option>`,
  )}</select></label>`;
}

export function telaEditarGasto(p: Projeto, l: Lancamento, numeroParcela: number, erro?: string): Bruto {
  const parc = l.parcelas.find((x) => x.numero === numeroParcela) ?? l.parcelas[0]!;
  const varias = l.parcelas.length > 1;
  return h`<header class="title"><h1>Editar gasto</h1></header>
  ${erro ? h`<section class="card">${erroHtml(erro)}</section>` : ''}
  <form id="form-editar-gasto" data-id="${l.id}" data-parcela="${String(parc.numero)}" novalidate>
    <h3 class="rot">${varias ? `Parcela ${parc.numero} de ${l.parcelas.length}` : 'Valor'}</h3>
    <label class="field grande"><span>Valor${varias ? ' desta parcela' : ''} (R$)</span><input name="valor" inputmode="decimal" value="${valorCampo(parc.valor)}" required></label>
    <label class="field"><span>Vencimento${varias ? ' desta parcela' : ''}</span><input type="date" name="vencimento" value="${parc.vencimento ?? ''}"></label>
    ${parc.pagamento ? h`<p class="note">Esta parcela já foi paga em ${dataLonga(parc.pagamento.data)}. O pagamento continua registrado.</p>` : ''}
    <h3 class="rot">Dados do gasto${varias ? ' (valem para todas as parcelas)' : ''}</h3>
    <label class="field"><span>Fornecedor</span><input name="fornecedor" value="${l.fornecedor}" maxlength="120" required></label>
    <label class="field"><span>Descrição</span><input name="descricao" value="${l.descricao}" maxlength="160"></label>
    ${lista('categoria', 'Categoria', p.categorias, l.categoria)}
    ${lista('etapa', 'Etapa da obra', p.etapasGasto, l.etapa)}
    ${lista('forma', 'Forma de pagamento', p.formasPagamento, l.forma)}
    ${lista('origem', 'Quem paga (previsto)', Object.values(ORIGENS), l.origem)}
    <label class="field"><span>Data da compra</span><input type="date" name="emissao" value="${l.emissao ?? ''}"></label>
    <label class="field"><span>Observações</span><input name="observacoes" value="${l.observacoes ?? ''}" maxlength="300"></label>
    <button class="btn" type="submit">Salvar alterações</button>
  </form>
  ${varias ? h`<p class="note centro">Para mudar o número de parcelas, exclua e lance de novo.</p>` : ''}
  <button class="btn sec espaco" data-acao="contas">Cancelar</button>`;
}

// ---------------------------------------------------------------- gaveta da etapa futura

/** Etapa 2 (adiantado): gastos pagos por fora, fora de todos os valores da obra atual. */
export function telaGaveta(p: Projeto, hoje: DataISO, erro?: string): Bruto {
  const gavetas = p.etapasForaDoOrcamento ?? [];
  const titulos = titulosDoProjeto(p, hoje).filter((t) => gavetas.includes(t.etapa));
  const pago = titulos.filter((t) => statusDo(t, hoje) === 'Pago').reduce((s, t) => s + t.valor, 0);
  const aPagar = titulos.filter((t) => statusDo(t, hoje) !== 'Pago').reduce((s, t) => s + t.valor, 0);
  const destinos = p.etapasGasto.filter((e) => !gavetas.includes(e));
  return h`<header class="title"><h1>Etapa 2 (adiantado)</h1></header>
  <section class="card">
    ${erroHtml(erro)}
    <p class="texto">Gastos da próxima etapa, pagos com recurso próprio por fora. <b>Não entram</b> no saldo, nos totais, no orçamento, no recurso próprio do contrato, na PLS nem na Saúde da obra.</p>
    <div class="two">
      <div class="mini"><span>Já pago</span><b>${reais(pago)}</b></div>
      <div class="mini"><span>A pagar</span><b>${reais(aPagar)}</b></div>
    </div>
    <p class="note">Para guardar um gasto novo aqui, lance pelo + e escolha a etapa "${gavetas.join('" ou "')}".</p>
  </section>

  <h2 class="day">Gastos guardados</h2>
  ${
    titulos.length
      ? h`<ul class="card lista">${titulos.map(
          (t) => h`<li><button class="item item-b" data-acao="abrir" data-chave="${t.chave}">
            <div class="t"><b>${t.fornecedor || t.descricao}</b><span>${t.descricao} · ${statusDo(t, hoje) === 'Pago' ? `pago em ${dataLonga(t.pagamento!.data)}` : `vence ${t.vencimento ? dataLonga(t.vencimento) : 'sem data'}`}</span></div>
            <div class="v">${reais(t.valor)}</div></button></li>`,
        )}</ul>`
      : h`<p class="note centro">Nenhum gasto guardado.</p>`
  }

  ${
    titulos.length && destinos.length
      ? h`<section class="card">
    <h2>Incorporar à obra</h2>
    <p class="texto">Use quando a Etapa 2 começar. Os gastos passam a contar na obra, na etapa escolhida. O que já foi pago entra junto como aporte de recurso próprio, então <b>o saldo da obra não muda</b>.</p>
    <form id="form-incorporar" data-gaveta="${gavetas[0]!}">
      <label class="field"><span>Levar para a etapa</span><select name="destino">${destinos.map((e) => h`<option>${e}</option>`)}</select></label>
      <button class="btn" type="submit">Incorporar à obra</button>
    </form>
  </section>`
      : ''
  }
  <button class="btn sec espaco" data-acao="mais">Voltar</button>`;
}
