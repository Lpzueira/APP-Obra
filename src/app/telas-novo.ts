/** Tela "Novo gasto": lança uma vez, as parcelas são geradas sozinhas. */
import { DESCRICAO_SEMANA, ORIGENS, descricaoDaSemana, dividirEmParcelas, ehMaoDeObra, semanaDeTrabalho, formatarReais as reais, type DataISO, type Lancamento, type Projeto, type ValorForaDoPadrao } from '../dominio';
import { bruto, h, type Bruto } from './html';
import { dataCurta } from './painel';
import { origensDePagamento } from './telas-contas';

export interface RascunhoGasto {
  valor: string;
  fornecedor: string;
  descricao: string;
  parcelas: number;
  emissao: DataISO;
  vencimento: DataISO;
  categoria: string;
  etapa: string;
  forma: string;
  origem: string;
  jaPago: boolean;
  banco: string;
  bancoNovo: string;
  origemPagamento: string;
  observacoes: string;
}

/** Valores iniciais: repete categoria, etapa e forma do último lançamento (menos toques). */
/** Mão de obra: emissão na segunda, vencimento na sexta (ou antes, se for feriado) e descrição da semana. */
export function aplicarSemana(r: RascunhoGasto, hoje: DataISO, semanasAtras = 0): RascunhoGasto {
  const s = semanaDeTrabalho(hoje, semanasAtras);
  const descricao = !r.descricao.trim() || DESCRICAO_SEMANA.test(r.descricao.trim()) ? descricaoDaSemana(s) : r.descricao;
  return { ...r, emissao: s.segunda, vencimento: s.vencimento, descricao };
}

export function rascunhoInicial(p: Projeto, hoje: DataISO): RascunhoGasto {
  const r = rascunhoBase(p, hoje);
  return ehMaoDeObra(r.categoria) ? aplicarSemana(r, hoje) : r;
}

function rascunhoBase(p: Projeto, hoje: DataISO): RascunhoGasto {
  const ultimo = p.lancamentos[p.lancamentos.length - 1];
  return {
    valor: '',
    fornecedor: '',
    descricao: '',
    parcelas: 1,
    emissao: hoje,
    vencimento: hoje,
    categoria: ultimo?.categoria && p.categorias.includes(ultimo.categoria) ? ultimo.categoria : (p.categorias[0] ?? ''),
    etapa: ultimo?.etapa && p.etapasGasto.includes(ultimo.etapa) ? ultimo.etapa : (p.etapasGasto[0] ?? ''),
    forma: ultimo?.forma && p.formasPagamento.includes(ultimo.forma) ? ultimo.forma : (p.formasPagamento[0] ?? ''),
    origem: ORIGENS.aDefinir,
    jaPago: false,
    banco: p.bancos.length === 1 ? p.bancos[0]! : '',
    bancoNovo: '',
    origemPagamento: '',
    observacoes: '',
  };
}

export function fornecedoresConhecidos(p: Projeto): string[] {
  return [...new Set(p.lancamentos.map((l) => l.fornecedor).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function textoParcelas(total: number, n: number): string {
  if (!total || n < 1) return '';
  const v = dividirEmParcelas(total, n);
  if (n === 1) return `À vista: ${reais(total)}`;
  const ultima = v[v.length - 1]!;
  return ultima === v[0] ? `${n}x de ${reais(v[0]!)}` : `${n}x de ${reais(v[0]!)} (última ${reais(ultima)})`;
}

/** Texto do aviso de valor fora do padrão (novo gasto e edição). */
export function textoForaDoPadrao(f: ValorForaDoPadrao): string {
  return `Esse valor está bem acima do normal. ${reais(f.valor)} em ${f.categoria} é cerca de ${f.vezes} vezes o valor comum dessa categoria (${reais(f.comum)}). O maior gasto até hoje foi ${reais(f.maior)}. Pode ter sido um zero a mais. Confere?`;
}

export function telaNovo(
  p: Projeto,
  r: RascunhoGasto,
  opcoes: { erros?: string[]; duplicados?: Lancamento[]; foraDoPadrao?: ValorForaDoPadrao; previa?: string } = {},
): Bruto {
  const sel = (nome: string, lista: string[], atual: string) =>
    h`<select name="${nome}" id="f-${nome}">${lista.map((x) => h`<option ${x === atual ? bruto('selected') : ''}>${x}</option>`)}</select>`;
  const chips = (nome: string, lista: string[], atual: string) =>
    h`<div class="chips">${lista.map(
      (x) => h`<label class="chip"><input type="radio" name="${nome}" value="${x}" ${x === atual ? bruto('checked') : ''}><span>${x === '__outro' ? '+ outro' : x}</span></label>`,
    )}</div>`;
  const atalhos = [1, 2, 3, 4, 5, 6, 10, 12];

  return h`<header class="title"><h1>Novo gasto</h1></header>
  <form id="form-novo" novalidate autocomplete="off">
    ${
      opcoes.foraDoPadrao
        ? h`<div class="alert a-atencao" role="alert"><span class="e" aria-hidden="true">🔎</span><span><b>Esse valor está bem acima do normal.</b><br>${reais(opcoes.foraDoPadrao.valor)} em <b>${opcoes.foraDoPadrao.categoria}</b> é cerca de ${opcoes.foraDoPadrao.vezes} vezes o valor comum dessa categoria (${reais(opcoes.foraDoPadrao.comum)}). O maior gasto até hoje foi ${reais(opcoes.foraDoPadrao.maior)}.<br>Pode ter sido um zero a mais. Confere?</span></div>
    <button class="btn sec" type="button" data-acao="corrigir-valor">Corrigir o valor</button>`
        : ''
    }
    <label class="field grande"><span>Valor total (R$)</span><input name="valor" inputmode="decimal" placeholder="0,00" value="${r.valor}" required autofocus></label>
    <label class="field"><span>Fornecedor</span><input name="fornecedor" list="lista-forn" value="${r.fornecedor}" placeholder="Loja, prestador…" required></label>
    <datalist id="lista-forn">${fornecedoresConhecidos(p).map((f) => h`<option value="${f}">`)}</datalist>
    <label class="field"><span>Descrição</span><input name="descricao" value="${r.descricao}" placeholder="O que foi comprado"></label>

    <fieldset class="field"><legend>Parcelas</legend>
      <div class="chips">${atalhos.map(
        (n) => h`<label class="chip"><input type="radio" name="parcelas" value="${n}" ${n === r.parcelas ? bruto('checked') : ''}><span>${n === 1 ? 'À vista' : `${n}x`}</span></label>`,
      )}</div>
      <label class="mt linha-mini"><span>Outro número:</span><input name="parcelasOutro" type="number" min="1" max="120" inputmode="numeric" value="${atalhos.includes(r.parcelas) ? '' : r.parcelas}"></label>
      <p class="note" id="previa">${opcoes.previa ?? ''}</p>
    </fieldset>
    ${blocoSemana(r)}
    <div class="two">
      <label class="field"><span>Emissão</span><input type="date" name="emissao" value="${r.emissao}"></label>
      <label class="field"><span>${r.parcelas > 1 ? '1º vencimento' : 'Vencimento'}</span><input type="date" name="vencimento" value="${r.vencimento}"></label>
    </div>

    <div class="two">
      <label class="field"><span>Categoria</span>${sel('categoria', p.categorias, r.categoria)}</label>
      <label class="field"><span>Etapa da obra</span>${sel('etapa', p.etapasGasto, r.etapa)}</label>
    </div>
    <fieldset class="field"><legend>Forma de pagamento</legend>${chips('forma', p.formasPagamento, r.forma)}</fieldset>
    <fieldset class="field"><legend>Quem paga</legend>${chips('origem', [ORIGENS.aDefinir, ...origensDePagamento()], r.origem)}</fieldset>

    <label class="field check-linha"><input type="checkbox" name="jaPago" ${r.jaPago ? bruto('checked') : ''}><span>${r.parcelas > 1 ? 'Já paguei a 1ª parcela' : 'Já paguei'} (no dia do vencimento)</span></label>
    <div class="${r.jaPago ? '' : 'oculto-total'}" id="bloco-pago">
      <fieldset class="field"><legend>Banco</legend>${chips('banco', [...p.bancos, '__outro'], r.banco || (p.bancos.length ? '' : '__outro'))}
        <input name="bancoNovo" class="mt" value="${r.bancoNovo}" placeholder="Nome do banco novo" aria-label="Nome do banco novo"></fieldset>
      <fieldset class="field"><legend>De onde saiu o dinheiro</legend>${chips('origemPagamento', origensDePagamento(), r.origemPagamento)}</fieldset>
    </div>
    <label class="field"><span>Observações</span><input name="observacoes" value="${r.observacoes}" placeholder="Opcional"></label>

    ${
      opcoes.erros?.length
        ? h`<div class="alert a-problema" role="alert"><span class="e" aria-hidden="true">⛔</span><span>${opcoes.erros.map((e) => h`${e}<br>`)}</span></div>`
        : ''
    }
    ${
      opcoes.duplicados?.length
        ? h`<div class="alert a-atencao" role="alert"><span class="e" aria-hidden="true">⚠️</span><span><b>Parece que você já lançou este gasto:</b><br>${opcoes.duplicados.map(
            (d) => h`${d.fornecedor}${d.descricao && d.descricao !== d.fornecedor ? ` · ${d.descricao}` : ''} · ${reais(d.parcelas.reduce((s, x) => s + x.valor, 0))}${d.emissao ? ` · ${dataCurta(d.emissao)}` : ''}<br>`,
          )}</span></div>
          <button class="btn" type="submit" name="mesmoAssim" value="1">Salvar mesmo assim</button>`
        : opcoes.foraDoPadrao
          ? h`<button class="btn" type="submit" name="mesmoAssim" value="1">Está certo, salvar</button>`
          : h`<button class="btn" type="submit">Salvar gasto</button>`
    }
    <button class="btn sec" type="button" data-acao="inicio">Cancelar</button>
  </form>`;
}

/** Atalhos e explicação da mão de obra da semana (só aparece nessa categoria). */
function blocoSemana(r: RascunhoGasto): Bruto | string {
  if (!ehMaoDeObra(r.categoria)) return '';
  const dia = (d: DataISO) => ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(`${d}T12:00:00Z`).getUTCDay()]!;
  const s = semanaDeTrabalho(r.emissao);
  const feriado = r.emissao === s.segunda && r.vencimento === s.vencimento && s.feriados.length
    ? h`<br>📅 ${s.feriados.map((f) => `${dataCurta(f.data)} é feriado (${f.nome})`).join('; ')}: vencimento na ${dia(s.vencimento)}.`
    : '';
  return h`<div class="field semana">
    <div class="chips"><button type="button" class="chip-b" data-acao="semana" data-semanas="0">Esta semana</button><button type="button" class="chip-b" data-acao="semana" data-semanas="1">Semana passada</button></div>
    <p class="note">Mão de obra: emissão na segunda e vencimento na sexta. Feriado local ou menos dias trabalhados? Troque as datas abaixo.${feriado}</p>
  </div>`;
}
