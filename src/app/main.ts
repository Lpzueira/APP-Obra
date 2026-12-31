/** Ponto de entrada do app: navegação, armazenamento, importação, lançar e pagar. */
import './estilo.css';
import {
  ErroDesenho,
  validarDesenhoCasa,
  ErroOperacao,
  ORIGENS,
  acertarSaldo,
  incorporarGaveta,
  calcularResumo,
  adicionarEntrada,
  calcularSaude,
  diferencaDeSaldo,
  editarEntrada,
  editarLancamento,
  excluirEntrada,
  type Origem,
  adicionarItemChecklist,
  alterarDataPrevista,
  desfazerEtapa,
  marcarItemChecklist,
  medidoAntesDaEtapa,
  percentualDaEtapaPeloAcumulado,
  percentualDe,
  registrarCredito,
  registrarMedicao,
  removerItemChecklist,
  totalALiberar,
  formatarPercentual,
  formatarReais,
  adicionarLancamento,
  criarLancamento,
  desfazerPagamento,
  excluirLancamento,
  novoId,
  pagarTitulo,
  possiveisDuplicados,
  valorForaDoPadrao,
  registrarAndamento,
  anotarItemGuia,
  definirFaseAtual,
  ehMaoDeObra,
  marcarItemGuia,
  preservarDadosDoApp,
  titulosDoProjeto,
  type DataISO,
  type NovoLancamento,
  type Projeto,
} from '../dominio';
import { lerXlsx, ErroPlanilha, type PlanilhaLida } from '../importacao/xlsx';
import { importarPlanilha211, type RelatorioImportacao } from '../importacao/planilha211';
import { exportarPlanilha } from '../exportacao/planilha';
import * as sessao from './sessao';
import { ErroCofre, validarSenha, type ArquivoBackup } from './cofre';
import { ErroFaceId, faceIdDisponivel } from './faceid';
import {
  lembreteBackup, telaBloqueio, telaConfirmarRestauracao, telaCriarSenha, telaOfertaFaceId, telaRedefinirSenha, telaSenhaDoBackup,
  telaTrocarSenha,
} from './telas-seguranca';
import {
  ESTADO_INICIAL, alertaDeTentativas, gravarTentativas, lerTentativas, mensagemDeErro, registrarErro, segundosParaEsperar,
  sugerirRecuperacao,
} from './tentativas';
import { lerPercentual, lerReais } from './formulario';
import { montarCaixa } from './painel-caixa';
import { painelEtapa, telaCaixa } from './telas-caixa';
import { aplicarLarguras, h, type Bruto } from './html';
import { montarPainel } from './painel';
import { barraDeAbas, telaBoasVindas, telaCarregando, telaInicio, telaMais, telaRelatorio, type Aba } from './telas';
import { blocoContas, categoriasComContas, painelConta, telaContas, type FiltroContas } from './telas-contas';
import { telaEditarEntrada, telaEditarGasto, telaEntradas, telaGaveta, telaSaude } from './telas-etapa8';
import { cartaoGuia, resumoGuia, telaFase, telaGuia } from './telas-guia';
import { cartaoCasa, cenaDaCasa, classesDaCasa, telaDesenhoCasa } from './telas-casa';
import { aplicarSemana, rascunhoInicial, telaNovo, textoForaDoPadrao, textoParcelas, type RascunhoGasto } from './telas-novo';

const raiz = document.getElementById('app')!;
let projeto: Projeto | undefined;
let abaAtual: Aba = 'inicio';
let filtro: FiltroContas = 'apagar';
let busca = '';
let categoriaContas = '';
let rascunho: RascunhoGasto | undefined;

/** Data de hoje no fuso do aparelho, como "AAAA-MM-DD". */
function hoje(): DataISO {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function mostrar(conteudo: Bruto, aba?: Aba): void {
  if (aba) abaAtual = aba;
  raiz.innerHTML = h`<main class="scroll ${aba ? 'com-abas' : ''}">${conteudo}</main>${aba ? barraDeAbas(aba) : ''}<div id="camada"></div>`.html;
  aplicarLarguras(raiz);
  window.scrollTo(0, 0);
}

function aviso(texto: string): void {
  document.querySelectorAll('.toast').forEach((t) => t.remove()); // um aviso por vez
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = texto;
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}

/** Grava uma alteração. Só troca os dados do app depois que a gravação deu certo. */
async function gravar(novo: Projeto): Promise<boolean> {
  try {
    await sessao.gravarProjeto(novo);
    projeto = novo;
    return true;
  } catch (e) {
    console.error(e);
    alert('Não consegui gravar no aparelho. Nada foi alterado.');
    return false;
  }
}

// ---------------------------------------------------------------- telas

let faceIdPossivel = false;
/** Alerta de tentativas de senha erradas, mostrado na tela inicial depois de entrar. */
let alertaSenha: string | undefined;

function irPara(aba: Aba): void {
  if (sessao.bloqueado()) return mostrarBloqueio();
  if (!projeto) return mostrar(telaBoasVindas());
  fecharCamada();
  if (aba === 'inicio') {
    mostrar(telaInicio(montarPainel(projeto, hoje()), lembreteBackup(sessao.protegido(), sessao.ultimoBackupEm()), alertaSenha, cartaoGuia(resumoGuia(projeto)), cartaoCasa(projeto, hoje(), verProjetadoCasa(), vistaCasa())), 'inicio');
    casaNoite = false;
    atualizarCasa();
  }
  else if (aba === 'contas') mostrarContas();
  else if (aba === 'mais') mostrarMais();
  else if (aba === 'caixa') mostrarCaixa();
  else if (aba === 'novo') {
    rascunho = rascunhoInicial(projeto, hoje());
    mostrarNovo();
  }
}

function mostrarContas(): void {
  const y = window.scrollY;
  if (categoriaContas && !categoriasComContas(projeto!, hoje()).includes(categoriaContas)) categoriaContas = '';
  mostrar(telaContas(projeto!, hoje(), filtro, busca, categoriaContas), 'contas');
  window.scrollTo(0, y);
}

function mostrarNovo(opcoes: Parameters<typeof telaNovo>[2] = {}): void {
  const r = rascunho!;
  mostrar(telaNovo(projeto!, r, { ...opcoes, previa: textoParcelas(lerReais(r.valor) ?? 0, r.parcelas) }), 'novo');
}

// ---------------------------------------------------------------- painel de conta (pagar)

function abrirConta(chave: string, erro?: string): void {
  const t = titulosDoProjeto(projeto!, hoje()).find((x) => x.chave === chave);
  if (!t) return;
  const camada = document.getElementById('camada')!;
  camada.innerHTML = painelConta(projeto!, t, hoje(), erro).html;
  document.body.classList.add('travado');
  camada.querySelector<HTMLElement>('.fechar')?.focus();
}

function fecharCamada(): void {
  const camada = document.getElementById('camada');
  if (camada) camada.innerHTML = '';
  document.body.classList.remove('travado');
}

function mostrarCaixa(): void {
  const y = window.scrollY;
  mostrar(telaCaixa(montarCaixa(projeto!, hoje())), 'caixa');
  window.scrollTo(0, y);
}

// ---------------------------------------------------------------- aba CAIXA

function abrirEtapa(numero: number, erro?: string): void {
  const c = montarCaixa(projeto!, hoje());
  const e = c.etapas.find((x) => x.numero === numero);
  if (!e) return;
  const anterior = c.etapas.find((x) => x.numero < numero && x.percentualMedido === undefined);
  const camada = document.getElementById('camada')!;
  camada.innerHTML = painelEtapa(projeto!, e, anterior?.nome, medidoAntesDaEtapa(projeto!, numero), hoje(), erro).html;
  document.body.classList.add('travado');
  camada.querySelector<HTMLElement>('.fechar')?.focus();
}

/** Aplica uma operação da CAIXA, grava e atualiza a tela; em erro, reabre o painel da etapa com a mensagem. */
async function operarCaixa(numero: number | undefined, f: () => Projeto, mensagem: string, manterPainel = false): Promise<void> {
  let novo: Projeto;
  try {
    novo = f();
  } catch (e) {
    if (e instanceof ErroOperacao && numero !== undefined) return abrirEtapa(numero, e.message);
    if (e instanceof ErroOperacao) return alert(e.message);
    throw e;
  }
  if (await gravar(novo)) {
    if (!manterPainel) fecharCamada();
    mostrarCaixa();
    if (mensagem) aviso(mensagem);
  }
}

function atualizarPreviaMedicao(form: HTMLFormElement): void {
  const numero = Number(form.dataset.numero);
  const acumulado = lerPercentual(String(new FormData(form).get('acumulado') ?? ''));
  const el = document.getElementById('previa-medicao');
  if (!el) return;
  const antes = medidoAntesDaEtapa(projeto!, numero);
  if (acumulado === undefined) return void (el.textContent = `Já medido antes: ${formatarPercentual(antes, 2)}.`);
  const daEtapa = percentualDaEtapaPeloAcumulado(projeto!, numero, acumulado);
  el.textContent =
    daEtapa > 0
      ? `Esta etapa fica com ${formatarPercentual(daEtapa, 2)} ≈ ${formatarReais(percentualDe(totalALiberar(projeto!.caixa), daEtapa))} a liberar.`
      : `O acumulado precisa passar de ${formatarPercentual(antes, 2)} (já medido antes).`;
}

function recarregarAbaAtual(): void {
  if (abaAtual === 'caixa') return mostrarCaixa();
  if (abaAtual === 'contas') mostrarContas();
  else irPara(abaAtual === 'novo' ? 'inicio' : abaAtual);
}

async function pagar(form: HTMLFormElement): Promise<void> {
  const chave = form.dataset.chave!;
  const d = new FormData(form);
  const banco = d.get('banco') === '__outro' ? String(d.get('bancoNovo') ?? '').trim() : String(d.get('banco') ?? '');
  const origem = String(d.get('origem') ?? '');
  if (!banco) return abrirConta(chave, 'Escolha o banco (ou escreva o nome de um banco novo).');
  if (!origem) return abrirConta(chave, 'Escolha de onde saiu o dinheiro.');
  let valorReal: number | undefined;
  if (d.has('valor')) {
    valorReal = lerReais(String(d.get('valor')));
    if (valorReal === undefined) return abrirConta(chave, 'Valor cobrado inválido.');
  }
  try {
    const novo = pagarTitulo(projeto!, chave, { data: String(d.get('data')), banco, origem }, valorReal);
    if (await gravar(novo)) {
      fecharCamada();
      recarregarAbaAtual();
      aviso('Pagamento registrado');
    }
  } catch (e) {
    if (e instanceof ErroOperacao) abrirConta(chave, e.message);
    else throw e;
  }
}

// ---------------------------------------------------------------- novo gasto

function lerRascunho(form: HTMLFormElement): RascunhoGasto {
  const d = new FormData(form);
  const s = (k: string) => String(d.get(k) ?? '');
  const outro = Number(s('parcelasOutro'));
  return {
    valor: s('valor'),
    fornecedor: s('fornecedor'),
    descricao: s('descricao'),
    parcelas: Number.isInteger(outro) && outro >= 1 && outro <= 120 ? outro : Number(s('parcelas')) || 1,
    emissao: s('emissao'),
    vencimento: s('vencimento'),
    categoria: s('categoria'),
    etapa: s('etapa'),
    forma: s('forma'),
    origem: s('origem'),
    jaPago: d.get('jaPago') === 'on',
    banco: s('banco'),
    bancoNovo: s('bancoNovo'),
    origemPagamento: s('origemPagamento'),
    observacoes: s('observacoes'),
  };
}

async function salvarGasto(form: HTMLFormElement, mesmoAssim: boolean): Promise<void> {
  const r = (rascunho = lerRascunho(form));
  const erros: string[] = [];
  const valor = lerReais(r.valor);
  if (valor === undefined) erros.push('Informe o valor (ex.: 1.250,00).');
  if (!r.fornecedor.trim()) erros.push('Informe o fornecedor.');
  if (!r.vencimento) erros.push('Informe o vencimento.');
  const banco = r.banco === '__outro' ? r.bancoNovo.trim() : r.banco;
  if (r.jaPago && !banco) erros.push('Escolha o banco do pagamento.');
  if (r.jaPago && !r.origemPagamento) erros.push('Escolha de onde saiu o dinheiro.');
  if (erros.length) return mostrarNovo({ erros });

  const dados: NovoLancamento = {
    id: novoId(),
    fornecedor: r.fornecedor,
    descricao: r.descricao.trim() || r.fornecedor.trim(),
    categoria: r.categoria,
    etapa: r.etapa,
    forma: r.forma,
    origem: r.origem,
    emissao: r.emissao || hoje(),
    observacoes: r.observacoes,
    valorTotal: valor!,
    quantidadeParcelas: r.parcelas,
    primeiroVencimento: r.vencimento,
  };
  try {
    if (!mesmoAssim) {
      const duplicados = possiveisDuplicados(criarLancamento(dados), projeto!.lancamentos);
      const foraDoPadrao = valorForaDoPadrao(projeto!, dados.categoria, dados.valorTotal);
      if (duplicados.length || foraDoPadrao) return mostrarNovo({ duplicados, ...(foraDoPadrao ? { foraDoPadrao } : {}) });
    }
    let { projeto: novo } = adicionarLancamento(projeto!, dados);
    if (r.jaPago) novo = pagarTitulo(novo, `${dados.id}#1`, { data: r.vencimento, banco, origem: r.origemPagamento });
    if (await gravar(novo)) {
      rascunho = undefined;
      irPara('inicio');
      aviso(r.parcelas > 1 ? `Gasto lançado em ${r.parcelas} parcelas` : 'Gasto lançado');
    }
  } catch (e) {
    if (e instanceof Error) mostrarNovo({ erros: [e.message] });
    else throw e;
  }
}

// ---------------------------------------------------------------- importação

async function lerArquivo(input: HTMLInputElement): Promise<void> {
  const arquivo = input.files?.[0];
  if (!arquivo) return;
  mostrar(telaCarregando('Lendo a planilha…'));
  try {
    revisar(await lerXlsx(await arquivo.arrayBuffer()));
  } catch (e) {
    const msg = e instanceof ErroPlanilha ? e.message : 'Não consegui ler este arquivo. Confira se é a planilha .xlsx.';
    if (!(e instanceof ErroPlanilha)) console.error(e);
    mostrar(telaBoasVindas(msg));
  }
}

let importacao: { planilha: PlanilhaLida; resultado: { projeto: Projeto; relatorio: RelatorioImportacao }; desmarcados: Set<string> } | undefined;

function revisar(planilha: PlanilhaLida): void {
  try {
    importacao = { planilha, resultado: importarPlanilha211(planilha), desmarcados: new Set() };
  } catch (e) {
    const msg = e instanceof ErroPlanilha ? e.message : 'A planilha tem algo que não consegui entender.';
    if (!(e instanceof ErroPlanilha)) console.error(e);
    return mostrar(telaBoasVindas(msg));
  }
  mostrar(telaRelatorio(importacao.resultado.relatorio, importacao.desmarcados));
}

async function confirmarImportacao(): Promise<void> {
  if (!importacao) return;
  const { planilha, resultado, desmarcados } = importacao;
  const final = desmarcados.size ? importarPlanilha211(planilha, { naoAgrupar: [...desmarcados] }) : resultado;
  if (projeto && !confirm('Isto vai substituir os gastos, entradas e dados da CAIXA pelos da planilha. O Guia da obra, o andamento da obra e o checklist da vistoria continuam. Continuar?')) return;
  mostrar(telaCarregando('Guardando no iPhone…'));
  const primeiraVez = !projeto;
  if (await gravar(preservarDadosDoApp(final.projeto, projeto))) {
    importacao = undefined;
    if (primeiraVez && !sessao.protegido()) mostrar(telaCriarSenha());
    else irPara('inicio');
  } else mostrar(telaBoasVindas('Não consegui guardar os dados no aparelho. Nada foi alterado.'));
}

function mostrarMais(): void {
  mostrar(
    telaMais({
      protegido: sessao.protegido(),
      faceIdLigado: sessao.temFaceId(),
      faceIdPossivel,
      ...(sessao.ultimoBackupEm() ? { ultimoBackupEm: sessao.ultimoBackupEm()! } : {}),
    }, totalDaGaveta()),
    'mais',
  );
}

/** Total da gaveta da etapa futura (ou nada, se não há gaveta com gastos). */
function totalDaGaveta(): { total: number } | undefined {
  if (!projeto?.etapasForaDoOrcamento?.length) return undefined;
  const g = calcularResumo(projeto, hoje()).foraDaObra;
  return g.pago + g.aPagar > 0 ? { total: g.pago + g.aPagar } : undefined;
}

async function incorporar(form: HTMLFormElement): Promise<void> {
  const gaveta = form.dataset.gaveta!;
  const destino = String(new FormData(form).get('destino') ?? '');
  let r: ReturnType<typeof incorporarGaveta>;
  try {
    r = incorporarGaveta(projeto!, gaveta, destino, hoje());
  } catch (e) {
    if (e instanceof ErroOperacao) return mostrar(telaGaveta(projeto!, hoje(), e.message), 'mais');
    throw e;
  }
  const texto = `Levar ${r.lancamentos} gasto${r.lancamentos > 1 ? 's' : ''} da gaveta para "${destino}"?` +
    (r.aporte > 0 ? ` O que já foi pago (${formatarReais(r.aporte)}) entra junto como aporte de recurso próprio, e o saldo da obra não muda.` : '');
  if (!confirm(texto)) return;
  if (await gravar(r.projeto)) {
    aviso('Gastos incorporados à obra');
    irPara('inicio');
  }
}

/** TAO descontada na liberação: corrige o valor pelo extrato (mantém a data da liberação). */
async function corrigirTao(form: HTMLFormElement): Promise<void> {
  const chave = form.dataset.chave!;
  const valor = lerReais(String(new FormData(form).get('valor') ?? ''));
  const t = titulosDoProjeto(projeto!, hoje()).find((x) => x.chave === chave);
  if (!t?.pagamento) return;
  if (valor === undefined || valor <= 0) return abrirConta(chave, 'Valor da TAO inválido.');
  if (await gravar(pagarTitulo(projeto!, chave, { data: t.pagamento.data, origem: ORIGENS.parcelaCaixa }, valor))) {
    fecharCamada();
    recarregarAbaAtual();
    aviso('Valor da TAO corrigido');
  }
}

// ---------------------------------------------------------------- Etapa 8: saúde, entradas, editar gasto

let faseAberta = '';
function mostrarGuia(): void {
  mostrar(telaGuia(projeto!), 'mais');
  window.scrollTo(0, 0);
}
function mostrarFase(id: string, manterRolagem = false): void {
  const y = window.scrollY;
  faseAberta = id;
  mostrar(telaFase(projeto!, id), 'mais');
  window.scrollTo(0, manterRolagem ? y : 0);
}
async function operarGuia(f: () => Projeto, mensagem = ''): Promise<void> {
  let novo: Projeto;
  try {
    novo = f();
  } catch (e) {
    if (e instanceof ErroOperacao) return alert(e.message);
    throw e;
  }
  // mantém abertos os "certo × errado" que estavam abertos (a nota salva pode fechar)
  const abertos = Array.from(document.querySelectorAll<HTMLDetailsElement>('details[data-det][open]'))
    .map((d) => d.dataset.det!)
    .filter((k) => !(mensagem === 'Nota salva' && k.endsWith(':nota')));
  if (await gravar(novo)) {
    mostrarFase(faseAberta, true);
    for (const k of abertos) document.querySelector<HTMLDetailsElement>(`details[data-det="${CSS.escape(k)}"]`)?.setAttribute('open', '');
    if (mensagem) aviso(mensagem);
  }
}

function mostrarSaude(): void {
  mostrar(telaSaude(calcularSaude(projeto!, hoje())), 'mais');
  window.scrollTo(0, 0);
}

function mostrarEntradas(erro?: string): void {
  mostrar(telaEntradas(projeto!, hoje(), erro), 'mais');
  if (erro) window.scrollTo(0, 0);
}

function lerEntrada(form: HTMLFormElement) {
  const d = new FormData(form);
  const valor = lerReais(String(d.get('valor') ?? ''));
  if (valor === undefined) throw new ErroOperacao('Valor inválido.');
  return {
    data: String(d.get('data') ?? ''),
    descricao: String(d.get('descricao') ?? ''),
    origem: String(d.get('origem') ?? '') as Origem,
    valor,
    recebida: d.get('recebida') !== 'nao',
  };
}

async function salvarEntrada(form: HTMLFormElement): Promise<void> {
  const id = form.dataset.id;
  let novo: Projeto;
  try {
    const e = lerEntrada(form);
    novo = id ? editarEntrada(projeto!, id, e) : adicionarEntrada(projeto!, e);
  } catch (e) {
    if (!(e instanceof ErroOperacao)) throw e;
    if (id) return abrirEntrada(id, e.message);
    return mostrarEntradas(e.message);
  }
  if (await gravar(novo)) {
    mostrarEntradas();
    aviso(id ? 'Entrada alterada' : 'Entrada registrada');
  }
}

function abrirEntrada(id: string, erro?: string): void {
  const e = projeto!.entradas.find((x) => x.id === id);
  if (!e) return mostrarEntradas();
  mostrar(telaEditarEntrada(e, hoje(), erro), 'mais');
  window.scrollTo(0, 0);
}

function previaAjuste(form: HTMLFormElement): void {
  const el = document.getElementById('previa-ajuste');
  if (!el) return;
  const saldo = lerReais(String(new FormData(form).get('saldo') ?? ''));
  if (saldo === undefined) return void (el.textContent = '');
  const dif = diferencaDeSaldo(projeto!, saldo, hoje());
  el.textContent =
    dif === 0 ? 'O app já está igual ao banco.' : `O app vai registrar ${formatarReais(dif)} como ajuste de saldo hoje.`;
}

async function acertar(form: HTMLFormElement): Promise<void> {
  const saldo = lerReais(String(new FormData(form).get('saldo') ?? ''));
  if (saldo === undefined) return mostrarEntradas('Digite o saldo que o banco mostra (ex.: 12.345,67).');
  let r: { projeto: Projeto; diferenca: number };
  try {
    r = acertarSaldo(projeto!, saldo, hoje(), hoje());
  } catch (e) {
    if (e instanceof ErroOperacao) return mostrarEntradas(e.message);
    throw e;
  }
  if (!confirm(`Registrar ${formatarReais(r.diferenca)} como ajuste de saldo?`)) return;
  if (await gravar(r.projeto)) {
    mostrarEntradas();
    aviso('Saldo acertado com o banco');
  }
}

function abrirEdicaoGasto(id: string, parcela: number, erro?: string): void {
  const l = projeto!.lancamentos.find((x) => x.id === id);
  if (!l) return;
  fecharCamada();
  mostrar(telaEditarGasto(projeto!, l, parcela, erro), 'contas');
  window.scrollTo(0, 0);
}

async function salvarEdicaoGasto(form: HTMLFormElement): Promise<void> {
  const id = form.dataset.id!;
  const numero = Number(form.dataset.parcela);
  const d = new FormData(form);
  const t = (k: string) => String(d.get(k) ?? '').trim();
  const valor = lerReais(t('valor'));
  if (valor === undefined) return abrirEdicaoGasto(id, numero, 'Valor inválido.');
  let novo: Projeto;
  try {
    novo = editarLancamento(
      projeto!,
      id,
      {
        fornecedor: t('fornecedor'),
        descricao: t('descricao'),
        categoria: t('categoria'),
        etapa: t('etapa'),
        forma: t('forma'),
        origem: t('origem') as Origem,
        ...(t('emissao') ? { emissao: t('emissao') } : {}),
        ...(t('observacoes') ? { observacoes: t('observacoes') } : {}),
      },
      { numero, valor, ...(t('vencimento') ? { vencimento: t('vencimento') } : {}) },
    );
  } catch (e) {
    if (e instanceof ErroOperacao) return abrirEdicaoGasto(id, numero, e.message);
    throw e;
  }
  const antes = projeto!.lancamentos.find((l) => l.id === id);
  const depois = novo.lancamentos.find((l) => l.id === id);
  const total = (l?: { parcelas: { valor: number }[] }) => (l ? l.parcelas.reduce((s, x) => s + x.valor, 0) : 0);
  if (depois && (total(depois) !== total(antes) || depois.categoria !== antes?.categoria)) {
    const fora = valorForaDoPadrao(projeto!, depois.categoria, total(depois), id);
    if (fora && !confirm(textoForaDoPadrao(fora) + '\n\nSalvar mesmo assim?')) return;
  }
  if (await gravar(novo)) {
    mostrarContas();
    aviso('Gasto alterado');
  }
}

// ---------------------------------------------------------------- segurança: bloqueio, senha, Face ID, backup

let fimDaEspera: ReturnType<typeof setTimeout> | undefined;

function mostrarBloqueio(erro?: string, comSenha?: boolean): void {
  const t = lerTentativas();
  const s = segundosParaEsperar(t, Date.now());
  if (!erro && s > 0) erro = mensagemDeErro(t, Date.now());
  mostrar(telaBloqueio(sessao.temFaceId(), erro, comSenha ?? (!sessao.temFaceId() || s > 0), sugerirRecuperacao(t)));
  clearTimeout(fimDaEspera);
  // quando a espera acaba, tira o aviso de "aguarde" da tela
  if (s > 0) fimDaEspera = setTimeout(() => { if (sessao.bloqueado()) mostrarBloqueio('Pode tentar a senha de novo.', true); }, s * 1000);
}

/** Entrada pela senha, com o freio de tentativas (1º erro avisa, 2º espera 30 s, 3º em diante 1 min). */
async function entrarComSenha(senha: string): Promise<void> {
  const t = lerTentativas();
  if (segundosParaEsperar(t, Date.now()) > 0) return mostrarBloqueio(mensagemDeErro(t, Date.now()), true);
  mostrar(telaCarregando('Abrindo…'));
  try {
    projeto = await sessao.desbloquearComSenha(senha);
  } catch (e) {
    if (e instanceof ErroCofre && e.message === 'Senha incorreta.') {
      const nova = registrarErro(t, Date.now());
      gravarTentativas(nova);
      return mostrarBloqueio(mensagemDeErro(nova, Date.now()), true);
    }
    return mostrarBloqueio(mensagem(e, 'Não consegui abrir os dados.'), true);
  }
  aposEntrar();
  irPara('inicio');
}

/** Depois de qualquer entrada certa: avisa se houve senhas erradas antes e zera a contagem. */
function aposEntrar(): void {
  alertaSenha = alertaDeTentativas(lerTentativas());
  gravarTentativas({ ...ESTADO_INICIAL });
}

const mensagem = (e: unknown, padrao: string) =>
  e instanceof ErroCofre || e instanceof ErroFaceId ? e.message : (console.error(e), padrao);

async function desbloquear(como: () => Promise<Projeto>): Promise<void> {
  mostrar(telaCarregando('Abrindo…'));
  try {
    projeto = await como();
    aposEntrar();
    irPara('inicio');
  } catch (e) {
    mostrarBloqueio(mensagem(e, 'Não consegui abrir os dados.'), true);
  }
}

async function criarSenha(form: HTMLFormElement): Promise<void> {
  const d = new FormData(form);
  const senha = String(d.get('senha') ?? '');
  const erro = validarSenha(senha, String(d.get('confirmacao') ?? ''));
  if (erro) return mostrar(telaCriarSenha(erro));
  mostrar(telaCarregando('Protegendo os dados…'));
  try {
    await sessao.criarSenha(projeto!, senha);
  } catch (e) {
    return mostrar(telaCriarSenha(mensagem(e, 'Não consegui criar a senha. Nada foi alterado.')));
  }
  aviso('Senha criada');
  if (faceIdPossivel) mostrar(telaOfertaFaceId());
  else irPara('inicio');
}

async function redefinirSenha(form: HTMLFormElement): Promise<void> {
  const d = new FormData(form);
  const nova = String(d.get('senha') ?? '');
  const erro = validarSenha(nova, String(d.get('confirmacao') ?? ''));
  if (erro) return mostrar(telaRedefinirSenha(erro));
  mostrar(telaCarregando('Salvando a senha nova…'));
  try {
    await sessao.redefinirSenhaPeloFaceId(nova);
  } catch (e) {
    return mostrar(telaRedefinirSenha(mensagem(e, 'Não consegui salvar a senha nova. Nada foi alterado.')));
  }
  alertaSenha = undefined;
  aviso('Senha nova criada. Faça um backup novo.');
  irPara('inicio');
}

async function trocarSenha(form: HTMLFormElement): Promise<void> {
  const d = new FormData(form);
  const nova = String(d.get('senha') ?? '');
  const erro = validarSenha(nova, String(d.get('confirmacao') ?? ''));
  if (erro) return mostrar(telaTrocarSenha(erro));
  mostrar(telaCarregando('Trocando a senha…'));
  try {
    await sessao.trocarSenha(String(d.get('atual') ?? ''), nova);
  } catch (e) {
    return mostrar(telaTrocarSenha(mensagem(e, 'Não consegui trocar a senha. Nada foi alterado.')));
  }
  alertaSenha = undefined;
  aviso('Senha trocada. Faça um backup novo.');
  mostrarMais();
}

async function ligarFaceId(): Promise<void> {
  try {
    await sessao.ligarFaceId();
  } catch (e) {
    return mostrar(telaOfertaFaceId(mensagem(e, 'Não consegui ligar o Face ID.')));
  }
  aviso('Face ID ligado');
  irPara('inicio');
}

async function fazerBackup(): Promise<void> {
  if (!projeto) return;
  const agora = new Date();
  let arquivo: File;
  try {
    arquivo = new File([await sessao.gerarBackup(projeto, agora)], `Backup APP OBRA ${hoje()}.json`, { type: 'application/json' });
  } catch (e) {
    return alert(mensagem(e, 'Não consegui gerar o backup. Nenhum dado foi alterado.'));
  }
  if ((await compartilhar(arquivo)) === 'cancelado') return;
  await sessao.marcarBackupFeito(agora).catch((e) => console.error(e));
  aviso('Backup gerado');
  mostrarMais();
}

// ---- Sua casa (desenho da obra) ----
const CHAVE_PROJ_CASA = 'obra-casa-projetado';
let casaNoite = false;
let casaTimer: ReturnType<typeof setTimeout> | undefined;
function verProjetadoCasa(): boolean {
  try { return localStorage.getItem(CHAVE_PROJ_CASA) === '1'; } catch { return false; }
}
const CHAVE_VISTA_CASA = 'obra-casa-vista';
/** Lado da casa escolhido por último (0 = fachada). */
function vistaCasa(): number {
  let n = 0;
  try { n = Number(localStorage.getItem(CHAVE_VISTA_CASA)); } catch { /* sem armazenamento: fachada */ }
  return Number.isInteger(n) && n > 0 && n <= (projeto?.desenhoCasa?.vistas?.length ?? 0) ? n : 0;
}
/** Troca o lado da casa sem mexer na linha do tempo. */
function trocarVistaCasa(n: number): void {
  const cena = raiz.querySelector<HTMLElement>('#casa-cena');
  if (!cena || !projeto?.desenhoCasa) return;
  try { localStorage.setItem(CHAVE_VISTA_CASA, String(n)); } catch { /* sem espaço: só não lembra */ }
  const f = Number(raiz.querySelectorAll<HTMLElement>('#casa-passos li')[Number(raiz.querySelector<HTMLInputElement>('#casa-tempo')!.value)]?.dataset.f);
  cena.innerHTML = cenaDaCasa(projeto.desenhoCasa, f, 'casa-svg', n).html;
  raiz.querySelectorAll<HTMLElement>('[data-acao="casa-vista"]').forEach((b) => {
    const ligado = Number(b.dataset.vista) === n;
    b.classList.toggle('ativo', ligado);
    b.setAttribute('aria-pressed', String(ligado));
  });
  raiz.querySelector('#casa-palco')?.classList.remove('ver-foto');
  atualizarCasa();
}
function naFachada(): boolean {
  const b = raiz.querySelector<HTMLElement>('[data-acao="casa-vista"].ativo');
  return !b || b.dataset.vista === '0';
}
function marcarBotaoCasa(ver: string, ligado = true): void {
  raiz.querySelectorAll<HTMLElement>('[data-acao="casa-ver"]').forEach((b) => {
    if (b.dataset.ver === 'noite') b.classList.toggle('ativo', casaNoite);
    else if (ligado) b.classList.toggle('ativo', b.dataset.ver === ver);
  });
}
/** Aplica o passo escolhido na linha do tempo: classes da cena, textos e, no fim, a imagem do projeto. */
function atualizarCasa(): void {
  const svg = raiz.querySelector<SVGElement>('#casa-svg');
  const tempo = raiz.querySelector<HTMLInputElement>('#casa-tempo');
  const palco = raiz.querySelector<HTMLElement>('#casa-palco');
  if (!svg || !tempo || !palco) return;
  const passo = raiz.querySelectorAll<HTMLElement>('#casa-passos li')[Number(tempo.value)];
  if (!passo) return;
  const f = Number(passo.dataset.f);
  const proj = raiz.querySelector<HTMLInputElement>('#casa-proj')?.checked ?? false;
  const pronta = Number(tempo.value) === Number(tempo.max);
  svg.setAttribute('class', classesDaCasa(f, { proj, noite: casaNoite && pronta }));
  raiz.querySelector('#casa-quando')!.textContent = passo.dataset.quando ?? '';
  raiz.querySelector('#casa-status')!.textContent = passo.dataset.texto ?? '';
  raiz.querySelector('#casa-botoes')?.classList.toggle('on', pronta);
  clearTimeout(casaTimer);
  palco.classList.toggle('noite', casaNoite && pronta);
  if (!pronta) { palco.classList.remove('ver-foto'); casaNoite = false; return; }
  // A imagem do projeto é da fachada: nos outros lados fica só o desenho.
  const temFoto = !!palco.querySelector('.casa-foto') && naFachada();
  raiz.querySelector('[data-acao="casa-ver"][data-ver="foto"]')?.classList.toggle('oculto-total', !naFachada());
  if (palco.classList.contains('ver-foto')) return marcarBotaoCasa('foto');
  marcarBotaoCasa('desenho');
  if (temFoto) casaTimer = setTimeout(() => { palco.classList.add('ver-foto'); marcarBotaoCasa('foto'); }, 2600);
}
function verCasa(ver: string): void {
  const palco = raiz.querySelector<HTMLElement>('#casa-palco');
  if (!palco) return;
  clearTimeout(casaTimer);
  if (ver === 'noite') casaNoite = !casaNoite;
  else palco.classList.toggle('ver-foto', ver === 'foto');
  marcarBotaoCasa(ver, ver !== 'noite');
  const svg = raiz.querySelector<SVGElement>('#casa-svg');
  const f = Number(raiz.querySelectorAll<HTMLElement>('#casa-passos li')[Number(raiz.querySelector<HTMLInputElement>('#casa-tempo')!.value)]?.dataset.f);
  svg?.setAttribute('class', classesDaCasa(f, { proj: raiz.querySelector<HTMLInputElement>('#casa-proj')?.checked ?? false, noite: casaNoite }));
  palco.classList.toggle('noite', casaNoite);
}
async function lerDesenhoCasa(input: HTMLInputElement): Promise<void> {
  const arq = input.files?.[0];
  input.value = '';
  if (!arq || !projeto) return;
  try {
    if (arq.size > 4 * 1024 * 1024) throw new ErroDesenho('Arquivo grande demais para ser o desenho da casa.');
    let dados: unknown;
    try { dados = JSON.parse(await arq.text()); } catch { throw new ErroDesenho('Este arquivo não é um desenho da casa do APP OBRA.'); }
    const desenho = validarDesenhoCasa(dados);
    if (await gravar({ ...projeto, desenhoCasa: desenho })) {
      mostrar(telaDesenhoCasa(projeto, hoje()), 'mais');
      aviso('Desenho da casa guardado');
    }
  } catch (e) {
    alert(e instanceof ErroDesenho ? e.message : 'Não consegui ler o arquivo do desenho.');
  }
}

let restauracao: { backup: ArquivoBackup; aberto?: { projeto: Projeto; chave: CryptoKey } } | undefined;

async function lerBackup(input: HTMLInputElement): Promise<void> {
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  try {
    if (f.size > 50 * 1024 * 1024) throw new ErroCofre('Arquivo grande demais para ser um backup do APP OBRA.');
    restauracao = { backup: sessao.lerArquivoBackup(await f.text()) };
    mostrar(telaSenhaDoBackup(restauracao.backup.criadoEm));
  } catch (e) {
    alert(mensagem(e, 'Não consegui ler o arquivo.'));
  }
}

async function abrirBackupComSenha(form: HTMLFormElement): Promise<void> {
  if (!restauracao) return;
  const { backup } = restauracao;
  mostrar(telaCarregando('Abrindo o backup…'));
  try {
    restauracao.aberto = await sessao.abrirArquivoBackup(backup, String(new FormData(form).get('senha') ?? ''));
  } catch (e) {
    return mostrar(telaSenhaDoBackup(backup.criadoEm, mensagem(e, 'Não consegui abrir o backup.')));
  }
  mostrar(telaConfirmarRestauracao(restauracao.aberto.projeto, backup.criadoEm, hoje(), !!projeto));
}

async function confirmarRestauracao(): Promise<void> {
  if (!restauracao?.aberto) return;
  mostrar(telaCarregando('Restaurando…'));
  try {
    await sessao.restaurar(restauracao.backup, restauracao.aberto);
  } catch (e) {
    alert(mensagem(e, 'Não consegui restaurar. Os dados do app não foram alterados.'));
    restauracao = undefined;
    return irPara('inicio');
  }
  projeto = restauracao.aberto.projeto;
  restauracao = undefined;
  aviso('Backup restaurado');
  if (faceIdPossivel) mostrar(telaOfertaFaceId());
  else irPara('inicio');
}

/** Abre o menu Compartilhar do iPhone; sem ele (computador), baixa o arquivo. */
async function compartilhar(arquivo: File): Promise<'compartilhado' | 'baixado' | 'cancelado'> {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo] });
      return 'compartilhado';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelado';
      console.error(e);
    }
  }
  const url = URL.createObjectURL(arquivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = arquivo.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'baixado';
}

// ---------------------------------------------------------------- exportar para Excel

const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Gera a planilha e abre o menu "Compartilhar" do iPhone (Salvar em Arquivos, enviar...). */
async function exportarExcel(): Promise<void> {
  if (!projeto) return;
  const data = hoje();
  let arquivo: File;
  try {
    arquivo = new File([exportarPlanilha(projeto, data)], `Controle de Obra ${data}.xlsx`, { type: TIPO_XLSX });
  } catch (e) {
    console.error(e);
    return alert('Não consegui gerar a planilha. Nenhum dado foi alterado.');
  }
  if ((await compartilhar(arquivo)) === 'baixado') aviso('Planilha gerada (sem senha: guarde com cuidado)');
}

// ---------------------------------------------------------------- eventos (um ouvinte para tudo)

raiz.addEventListener('click', async (ev) => {
  const alvo = (ev.target as HTMLElement).closest<HTMLElement>('[data-acao]');
  if (!alvo) return;
  const acao = alvo.dataset.acao!;
  if (acao === 'inicio' || acao === 'contas' || acao === 'mais' || acao === 'novo' || acao === 'caixa') {
    importacao = undefined;
    return irPara(acao);
  }
  if (acao === 'filtro') {
    filtro = alvo.dataset.valor as FiltroContas;
    return mostrar(telaContas(projeto!, hoje(), filtro, busca, categoriaContas), 'contas');
  }
  if (acao === 'abrir') return abrirConta(alvo.dataset.chave!);
  if (acao === 'fechar') return fecharCamada();
  if (acao === 'desfazer') {
    if (await gravar(desfazerPagamento(projeto!, alvo.dataset.chave!))) {
      fecharCamada();
      recarregarAbaAtual();
      aviso('Pagamento desfeito');
    }
    return;
  }
  if (acao === 'excluir') {
    const l = projeto!.lancamentos.find((x) => x.id === alvo.dataset.id);
    if (!l || !confirm(`Excluir "${l.fornecedor} – ${l.descricao}"${l.parcelas.length > 1 ? ` e as ${l.parcelas.length} parcelas` : ''}? Não dá para desfazer.`)) return;
    if (await gravar(excluirLancamento(projeto!, l.id))) {
      fecharCamada();
      recarregarAbaAtual();
      aviso('Lançamento excluído');
    }
    return;
  }
  if (acao === 'saude') return mostrarSaude();
  if (acao === 'guia') return mostrarGuia();
  if (acao === 'casa') return mostrar(telaDesenhoCasa(projeto!, hoje()), 'mais');
  if (acao === 'casa-remover') {
    if (!confirm('Remover o desenho da casa deste iPhone? Você pode importar o arquivo de novo depois.')) return;
    const { desenhoCasa: _fora, ...semDesenho } = projeto!;
    return void gravar(semDesenho).then((ok) => { if (ok) { mostrar(telaDesenhoCasa(projeto!, hoje()), 'mais'); aviso('Desenho removido'); } });
  }
  if (acao === 'casa-vista') return trocarVistaCasa(Number(alvo.dataset.vista));
  if (acao === 'casa-ver') return verCasa(alvo.dataset.ver ?? 'desenho');
  if (acao === 'guia-fase') return mostrarFase(alvo.dataset.fase ?? '');
  if (acao === 'guia-fase-atual') {
    faseAberta = alvo.dataset.fase ?? '';
    return void operarGuia(() => definirFaseAtual(projeto!, faseAberta), 'Fase atual da obra atualizada');
  }
  if (acao === 'guia-ampliar') {
    alvo.classList.toggle('ampliado');
    return;
  }
  if (acao === 'semana') {
    const form = document.querySelector<HTMLFormElement>('#form-novo');
    if (form) rascunho = aplicarSemana(lerRascunho(form), hoje(), Number(alvo.dataset.semanas) || 0);
    mostrarNovo();
    return;
  }
  if (acao === 'corrigir-valor') {
    // volta ao formulário normal (sem o aviso), com o que já foi digitado, e leva ao campo do valor
    const form = document.querySelector<HTMLFormElement>('#form-novo');
    if (form) rascunho = lerRascunho(form);
    mostrarNovo();
    const campo = document.querySelector<HTMLInputElement>('#form-novo input[name=valor]');
    campo?.focus();
    campo?.select();
    return;
  }
  if (acao === 'entradas') return mostrarEntradas();
  if (acao === 'mais') return mostrarMais();
  if (acao === 'contas') return mostrarContas();
  if (acao === 'abrir-entrada') return abrirEntrada(alvo.dataset.id!);
  if (acao === 'excluir-entrada') {
    if (!confirm('Excluir esta entrada? Não dá para desfazer.')) return;
    if (await gravar(excluirEntrada(projeto!, alvo.dataset.id!))) {
      mostrarEntradas();
      aviso('Entrada excluída');
    }
    return;
  }
  if (acao === 'editar-gasto') return abrirEdicaoGasto(alvo.dataset.id!, Number(alvo.dataset.parcela));
  if (acao === 'confirmar-importacao') return confirmarImportacao();
  if (acao === 'exportar') return exportarExcel();
  if (acao === 'desbloquear-faceid') return desbloquear(() => sessao.desbloquearComFaceId());
  if (acao === 'usar-senha') return mostrarBloqueio(undefined, true);
  if (acao === 'gaveta') return mostrar(telaGaveta(projeto!, hoje()), 'mais');
  if (acao === 'recuperar-senha') {
    await desbloquear(() => sessao.desbloquearComFaceId());
    if (!sessao.bloqueado()) mostrar(telaRedefinirSenha());
    return;
  }
  if (acao === 'proteger') return mostrar(telaCriarSenha());
  if (acao === 'oferecer-faceid') return mostrar(telaOfertaFaceId());
  if (acao === 'ligar-faceid') return ligarFaceId();
  if (acao === 'desligar-faceid') {
    if (!confirm('Desligar o Face ID? Você vai entrar com a senha.')) return;
    await sessao.desligarFaceId().catch((e) => alert(mensagem(e, 'Não consegui desligar o Face ID.')));
    aviso('Face ID desligado. Você pode apagar a chave em Ajustes → Senhas.');
    return mostrarMais();
  }
  if (acao === 'trocar-senha') return mostrar(telaTrocarSenha());
  if (acao === 'backup') return fazerBackup();
  if (acao === 'confirmar-restauracao') return confirmarRestauracao();
  if (acao === 'cancelar-restauracao') {
    restauracao = undefined;
    return projeto ? mostrarMais() : mostrar(telaBoasVindas());
  }
  if (acao === 'etapa') return abrirEtapa(Number(alvo.dataset.numero));
  if (acao === 'desfazer-etapa') {
    const n = Number(alvo.dataset.numero);
    if (!confirm('Desfazer o último registro desta etapa?')) return;
    return operarCaixa(n, () => desfazerEtapa(projeto!, n), 'Desfeito');
  }
  if (acao === 'remover-item') {
    const n = Number(alvo.dataset.etapa);
    return operarCaixa(undefined, () => removerItemChecklist(projeto!, n, Number(alvo.dataset.indice)), '');
  }
});

raiz.addEventListener('change', (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.id === 'arquivo') return void lerArquivo(el);
  if (el.id === 'arquivo-backup') return void lerBackup(el);
  if (el.id === 'arquivo-casa') return void lerDesenhoCasa(el);
  if (el.id === 'categoria-contas') {
    categoriaContas = el.value;
    const lista = document.getElementById('lista-contas');
    if (lista) lista.innerHTML = blocoContas(projeto!, hoje(), filtro, busca, categoriaContas).html;
    return;
  }
  if (el.id === 'casa-proj') {
    try { localStorage.setItem(CHAVE_PROJ_CASA, el.checked ? '1' : '0'); } catch { /* sem espaço: só não lembra */ }
    return atualizarCasa();
  }
  if (el.dataset.guia) {
    const id = el.dataset.guia;
    return void operarGuia(() => marcarItemGuia(projeto!, id, el.checked, hoje()));
  }
  if (el.dataset.check) {
    const [n, i] = el.dataset.check.split(':').map(Number) as [number, number];
    return void operarCaixa(undefined, () => marcarItemChecklist(projeto!, n, i, el.checked), '');
  }
  if (el.dataset.grupo && importacao) {
    if (el.checked) importacao.desmarcados.delete(el.dataset.grupo);
    else importacao.desmarcados.add(el.dataset.grupo);
  }
  const form = el.form;
  if (form?.id === 'form-novo') {
    rascunho = lerRascunho(form);
    if (el.name === 'categoria') {
      if (ehMaoDeObra(rascunho.categoria)) rascunho = aplicarSemana(rascunho, hoje());
      return mostrarNovo();
    }
    if (el.name === 'parcelas') (form.elements.namedItem('parcelasOutro') as HTMLInputElement).value = '';
    if (el.name === 'jaPago') document.getElementById('bloco-pago')?.classList.toggle('oculto-total', !el.checked);
    if (el.name === 'bancoNovo' || el.name === 'banco') return;
    atualizarPrevia(form);
  }
});

raiz.addEventListener('input', (ev) => {
  if ((ev.target as HTMLElement).id === 'casa-tempo') return atualizarCasa();
  const el = ev.target as HTMLInputElement;
  if (el.id === 'busca') {
    busca = el.value;
    const lista = document.getElementById('lista-contas');
    if (lista) lista.innerHTML = blocoContas(projeto!, hoje(), filtro, busca, categoriaContas).html;
    return;
  }
  if (el.form?.id === 'form-medicao') return atualizarPreviaMedicao(el.form);
  if (el.form?.id === 'form-ajuste') return previaAjuste(el.form);
  if (el.form?.id === 'form-novo' && (el.name === 'valor' || el.name === 'parcelasOutro')) {
    rascunho = lerRascunho(el.form);
    atualizarPrevia(el.form);
  }
});

function atualizarPrevia(form: HTMLFormElement): void {
  const r = lerRascunho(form);
  const previa = document.getElementById('previa');
  if (previa) previa.textContent = textoParcelas(lerReais(r.valor) ?? 0, r.parcelas);
}

raiz.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const form = ev.target as HTMLFormElement;
  if (form.id === 'form-pagar') void pagar(form);
  if (form.id === 'form-entrar') return void entrarComSenha(String(new FormData(form).get('senha') ?? ''));
  if (form.id === 'form-redefinir-senha') return void redefinirSenha(form);
  if (form.id === 'form-incorporar') return void incorporar(form);
  if (form.id === 'form-criar-senha') return void criarSenha(form);
  if (form.id === 'form-trocar-senha') return void trocarSenha(form);
  if (form.id === 'form-restaurar') return void abrirBackupComSenha(form);
  if (form.id === 'form-entrada' || form.id === 'form-editar-entrada') return void salvarEntrada(form);
  if (form.id === 'form-ajuste') return void acertar(form);
  if (form.id === 'form-valor-tao') return void corrigirTao(form);
  if (form.id === 'form-editar-gasto') return void salvarEdicaoGasto(form);
  const n = Number(form.dataset.numero ?? form.dataset.etapa);
  const d = new FormData(form);
  if (form.id === 'form-medicao') {
    const acumulado = lerPercentual(String(d.get('acumulado') ?? ''));
    if (acumulado === undefined) return abrirEtapa(n, 'Informe o % acumulado da PLS (ex.: 35,2).');
    void operarCaixa(n, () => registrarMedicao(projeto!, n, { data: String(d.get('data')), acumulado }), 'Medição registrada');
  }
  if (form.id === 'form-credito') {
    const valor = lerReais(String(d.get('valor') ?? ''));
    if (valor === undefined) return abrirEtapa(n, 'Valor recebido inválido.');
    const calculado = montarCaixa(projeto!, hoje()).etapas.find((x) => x.numero === n)?.valor;
    const dados = { data: String(d.get('data')), ...(valor !== calculado ? { valorRecebido: valor } : {}) };
    void operarCaixa(n, () => registrarCredito(projeto!, n, dados), 'Crédito registrado');
  }
  if (form.id === 'form-data-prevista') {
    void operarCaixa(n, () => alterarDataPrevista(projeto!, n, String(d.get('data'))), 'Data prevista alterada');
  }
  if (form.dataset.guiaNota) {
    const id = form.dataset.guiaNota;
    void operarGuia(() => anotarItemGuia(projeto!, id, String(d.get('nota') ?? ''), hoje()), 'Nota salva');
    return;
  }
  if (form.id === 'form-andamento') {
    const percentual = lerPercentual(String(d.get('percentual') ?? ''));
    if (percentual === undefined) return alert('Informe o % da obra pronto hoje (ex.: 28).');
    void operarCaixa(undefined, () => registrarAndamento(projeto!, hoje(), percentual), 'Andamento salvo');
    return;
  }
  if (form.id === 'form-check') {
    void operarCaixa(undefined, () => adicionarItemChecklist(projeto!, n, String(d.get('texto') ?? '')), '');
  }
  if (form.id === 'form-novo') {
    const botao = (ev as SubmitEvent).submitter as HTMLButtonElement | null;
    void salvarGasto(form, botao?.name === 'mesmoAssim');
  }
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') fecharCamada();
});

// Ao voltar para o app num outro dia, atualiza a data e os prazos na tela inicial.
// Por segurança, o app tranca sozinho se ficar 5 minutos em segundo plano.
const TRANCAR_APOS_MS = 5 * 60_000;
let escondidoEm = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    escondidoEm = Date.now();
    return;
  }
  if (sessao.protegido() && !sessao.bloqueado() && escondidoEm && Date.now() - escondidoEm > TRANCAR_APOS_MS) {
    sessao.bloquear();
    projeto = undefined;
    rascunho = undefined;
    return mostrarBloqueio();
  }
  if (projeto && abaAtual === 'inicio' && !document.querySelector('#camada .sheet')) irPara('inicio');
});

async function iniciar(): Promise<void> {
  mostrar(telaCarregando('Abrindo…'));
  faceIdPossivel = await faceIdDisponivel();
  try {
    projeto = await sessao.iniciarSessao();
  } catch (e) {
    console.error(e);
  }
  irPara('inicio');
}

void iniciar();

// Pede ao iPhone para tratar os dados como permanentes (não apagar para liberar espaço).
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

// Funcionar sem internet: registra o service worker (só no app publicado, não durante o desenvolvimento).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.error('Modo offline indisponível:', e));
}
