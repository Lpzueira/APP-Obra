/**
 * "Saúde da obra": indicadores para saber se o gasto acompanha o andamento da obra.
 *
 * Base de comparação (decisão do dono): o TETO é o valor da obra no contrato da CAIXA
 * (`valorObraPLS`). Obra executada = avanço medido na PLS × teto.
 * Só entram os gastos de CONSTRUÇÃO (`categoriasConstrucao`: materiais, mão de obra…);
 * taxas, projetos e encargos do financiamento ficam de fora.
 */
import { somar, type Centavos } from './dinheiro';
import { mesDe, somarDias, somarMeses, type DataISO, type MesISO } from './datas';
import { avancoMedido, jurosEstimados } from './caixa';
import { mesDoTitulo, statusDo, titulosDoProjeto } from './contas';
import { calcularResumo, foraDoOrcamento } from './resumo';
import type { EtapaCaixa, Projeto } from './tipos';

export type TomSaude = 'ok' | 'atencao' | 'problema' | 'info';

/** Abaixo deste avanço a projeção do custo final ainda é pouco confiável. */
export const AVANCO_MINIMO_PROJECAO = 0.3;

export interface CategoriaSaude {
  nome: string;
  orcado: Centavos;
  pago: Centavos;
  comprometido: Centavos;
  /** pago ÷ orçado */
  consumoPago: number;
  /** comprometido ÷ orçado */
  consumoComprometido: number;
  tom: TomSaude;
  texto: string;
}

export interface SaudeObra {
  hoje: DataISO;
  teto: Centavos;
  avanco: number;
  /** Data da última PLS medida. */
  dataMedicao?: DataISO;
  executado: Centavos;
  pagoConstrucao: Centavos;
  comprometidoConstrucao: Centavos;
  categorias: CategoriaSaude[];
  custoPorReal: { valor?: number; tom: TomSaude; texto: string };
  projecao: { valor?: Centavos; confiavel: boolean; tom: TomSaude; texto: string };
  prazo: { dias?: number; tom: TomSaude; texto: string; custoMesDeAtraso?: Centavos };
  caixa: { menorSaldo?: Centavos; mesMenorSaldo?: MesISO; proximaLiberacao?: DataISO; contasAteLiberacao: Centavos; tom: TomSaude; texto: string };
  ritmo: { mediaMensal: Centavos; necessarioPorMes?: Centavos; mesesRestantes: number; tom: TomSaude; texto: string };
}

const pct = (f: number) => `${(f * 100).toFixed(0)}%`;
const reais = (c: Centavos) =>
  (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const DIA = 86_400_000;
const dias = (de: DataISO, ate: DataISO) => Math.round((Date.parse(ate) - Date.parse(de)) / DIA);

/** Tolerância (pontos percentuais) do consumo do orçado acima do avanço. Material comprado antes é normal. */
function folga(nome: string): { atencao: number; problema: number } {
  return /materia|equipament/i.test(nome) ? { atencao: 0.2, problema: 0.35 } : { atencao: 0.1, problema: 0.2 };
}

/**
 * Data em que o cronograma previa chegar a um avanço: interpola em linha reta entre as
 * datas de referência das etapas (antes da 1ª etapa, começa do zero 30 dias antes).
 */
export function dataPrevistaParaAvanco(etapas: readonly EtapaCaixa[], avanco: number): DataISO | undefined {
  const ord = [...etapas].sort((a, b) => a.numero - b.numero);
  if (!ord.length) return undefined;
  let antesData = somarDias(ord[0]!.mesReferencia, -30);
  let antesAc = 0;
  for (const e of ord) {
    const ac = antesAc + e.percentualPrevisto;
    if (avanco <= ac + 1e-9) {
      const frac = ac > antesAc ? (avanco - antesAc) / (ac - antesAc) : 1;
      return somarDias(antesData, Math.round(frac * dias(antesData, e.mesReferencia) + 1e-9));
    }
    antesData = e.mesReferencia;
    antesAc = ac;
  }
  return ord[ord.length - 1]!.mesReferencia;
}

export function calcularSaude(p: Projeto, hoje: DataISO): SaudeObra {
  const r = calcularResumo(p, hoje);
  const teto = p.valorObraPLS;
  const avanco = avancoMedido(p.caixa);
  const executado = Math.round(teto * avanco);
  const titulos = titulosDoProjeto(p, hoje);
  const ehConstrucao = (cat: string) => p.categoriasConstrucao.includes(cat);
  const construcao = titulos.filter((t) => ehConstrucao(t.categoria) && !foraDoOrcamento(p, t));
  const pagos = construcao.filter((t) => statusDo(t, hoje) === 'Pago');
  const pagoConstrucao = somar(pagos.map((t) => t.valor));
  const comprometidoConstrucao = somar(construcao.map((t) => t.valor));
  const medidas = p.caixa.etapas.filter((e) => e.percentualMedido !== undefined && e.dataLevantamento);
  const dataMedicao = medidas.map((e) => e.dataLevantamento!).sort().at(-1);

  // ① cada categoria × avanço
  const categorias: CategoriaSaude[] = r.porCategoria
    .filter((g) => ehConstrucao(g.nome) && (g.orcado ?? 0) > 0)
    .map((g) => {
      const orcado = g.orcado!;
      const daCategoria = construcao.filter((t) => t.categoria === g.nome);
      const pagoCat = somar(daCategoria.filter((t) => statusDo(t, hoje) === 'Pago').map((t) => t.valor));
      const totalCat = somar(daCategoria.map((t) => t.valor));
      const consumoPago = pagoCat / orcado;
      const consumoComprometido = totalCat / orcado;
      const f = folga(g.nome);
      const acima = consumoPago - avanco;
      const tom: TomSaude = acima > f.problema ? 'problema' : acima > f.atencao ? 'atencao' : 'ok';
      const vezes = avanco > 0 ? consumoPago / avanco : 0;
      const texto =
        tom === 'ok'
          ? `Pago ${pct(consumoPago)} do orçado, com a obra em ${pct(avanco)}: acompanha o andamento.`
          : `Pago ${pct(consumoPago)} do orçado, com a obra em ${pct(avanco)}${vezes >= 1.5 ? ` (${vezes.toFixed(1).replace('.', ',')}× o ritmo da obra)` : ''}.` +
            (/materia|equipament/i.test(g.nome) ? ' Comprar antes da etapa é normal; confira se não há compra repetida ou cara.' : ' Este gasto costuma acompanhar o serviço feito: vale conferir.');
      return { nome: g.nome, orcado, pago: pagoCat, comprometido: totalCat, consumoPago, consumoComprometido, tom, texto };
    });

  // ② quanto pagou por R$ 1,00 de obra feita
  let custoPorReal: SaudeObra['custoPorReal'];
  if (executado <= 0) {
    custoPorReal = { tom: 'info', texto: 'Aparece depois da primeira medição da CAIXA.' };
  } else {
    const v = pagoConstrucao / executado;
    const tom: TomSaude = v <= 1.05 ? 'ok' : v <= 1.2 ? 'atencao' : 'problema';
    custoPorReal = {
      valor: v,
      tom,
      texto:
        v <= 1.05
          ? 'O que você pagou está de acordo com a obra feita.'
          : `Você pagou ${reais(pagoConstrucao)} para ${reais(executado)} de obra medida. Parte pode ser material comprado antes; se não cair nas próximas medições, é sinal de gasto acima do previsto.`,
    };
  }

  // ③ custo final projetado
  let projecao: SaudeObra['projecao'];
  if (avanco <= 0) {
    projecao = { confiavel: false, tom: 'info', texto: 'Aparece depois da primeira medição da CAIXA.' };
  } else {
    const valor = Math.round(pagoConstrucao / avanco);
    const confiavel = avanco >= AVANCO_MINIMO_PROJECAO;
    const dif = valor / teto - 1;
    let tom: TomSaude = dif <= 0 ? 'ok' : dif <= 0.1 ? 'atencao' : 'problema';
    if (!confiavel && tom === 'problema') tom = 'atencao';
    projecao = {
      valor,
      confiavel,
      tom,
      texto:
        (dif <= 0
          ? `No ritmo atual, a construção fica dentro do teto de ${reais(teto)}.`
          : `No ritmo atual, a construção custaria ${pct(dif)} acima do teto de ${reais(teto)}.`) +
        (confiavel ? '' : ` Com a obra em ${pct(avanco)}, esta conta ainda é pouco confiável (fica melhor a partir de ${pct(AVANCO_MINIMO_PROJECAO)}).`),
    };
  }

  // ④ prazo
  const juros = jurosEstimados(p.caixa);
  const custoMesDeAtraso = juros.at(-1)?.valor;
  let prazo: SaudeObra['prazo'];
  if (!dataMedicao || avanco <= 0) {
    prazo = { tom: 'info', texto: 'Aparece depois da primeira medição da CAIXA.' };
  } else {
    const prevista = dataPrevistaParaAvanco(p.caixa.etapas, avanco)!;
    const d = dias(prevista, dataMedicao); // positivo = chegou depois do previsto
    const tom: TomSaude = d <= 7 ? 'ok' : d <= 30 ? 'atencao' : 'problema';
    const base = d > 7 ? `A obra está cerca de ${d} dias atrasada em relação ao cronograma.` : d < -7 ? `A obra está cerca de ${-d} dias adiantada.` : 'A obra está em dia com o cronograma.';
    prazo = {
      dias: d,
      tom,
      texto: base + (custoMesDeAtraso ? ` Cada mês a mais no fim da obra custa cerca de ${reais(custoMesDeAtraso)} de juros de obra.` : ''),
      ...(custoMesDeAtraso ? { custoMesDeAtraso } : {}),
    };
  }

  // ⑤ fôlego de caixa
  const mesAtual = mesDe(hoje);
  const futuros = r.caixaMensal.filter((m) => m.mes >= mesAtual);
  const menor = [...futuros].sort((a, b) => a.saldoProjetado - b.saldoProjetado)[0];
  const proximaEtapa = [...p.caixa.etapas].sort((a, b) => a.numero - b.numero).find((e) => !e.dataLiberacao);
  const proximaLiberacao = proximaEtapa?.mesReferencia;
  const contasAteLiberacao = somar(
    titulos
      .filter((t) => statusDo(t, hoje) !== 'Pago' && t.vencimento && (!proximaLiberacao || t.vencimento <= proximaLiberacao))
      .map((t) => t.valor),
  );

  // ⑥ ritmo de gasto (construção)
  const ult3 = [0, 1, 2].map((i) => somarMeses(`${mesAtual}-01`, -i).slice(0, 7));
  const mediaMensal = Math.round(somar(pagos.filter((t) => ult3.includes(mesDoTitulo(t) ?? '')).map((t) => t.valor)) / 3);
  const ultimaEtapa = [...p.caixa.etapas].sort((a, b) => a.numero - b.numero).at(-1);
  const mesesRestantes = ultimaEtapa ? Math.max(1, Math.round(dias(hoje, ultimaEtapa.mesReferencia) / 30.4)) : 1;
  const faltaAteTeto = Math.max(0, teto - pagoConstrucao);
  const necessarioPorMes = Math.round(faltaAteTeto / mesesRestantes);
  const rel = necessarioPorMes > 0 ? mediaMensal / necessarioPorMes : 0;
  const ritmo: SaudeObra['ritmo'] = {
    mediaMensal,
    necessarioPorMes,
    mesesRestantes,
    tom: rel > 1.25 ? 'atencao' : 'ok',
    texto:
      `Nos últimos 3 meses você pagou em média ${reais(mediaMensal)} por mês em construção. ` +
      `Para terminar dentro do teto em ${mesesRestantes} ${mesesRestantes === 1 ? 'mês' : 'meses'}, a média seria ${reais(necessarioPorMes)} por mês.` +
      (rel > 1.25 ? ' O ritmo atual está acima disso.' : ''),
  };

  const tomCaixa: TomSaude = !menor ? 'info' : menor.saldoProjetado < 0 ? 'problema' : menor.saldoProjetado < mediaMensal ? 'atencao' : 'ok';
  const caixa: SaudeObra['caixa'] = {
    contasAteLiberacao,
    tom: tomCaixa,
    texto: !menor
      ? 'Sem previsão de caixa.'
      : menor.saldoProjetado < 0
        ? `O saldo previsto fica negativo em ${reais(menor.saldoProjetado)} no mês ${menor.mes.slice(5)}/${menor.mes.slice(2, 4)}. Planeje um aporte ou adie compras.`
        : `O menor saldo previsto é ${reais(menor.saldoProjetado)} no mês ${menor.mes.slice(5)}/${menor.mes.slice(2, 4)}.`,
    ...(menor ? { menorSaldo: menor.saldoProjetado, mesMenorSaldo: menor.mes } : {}),
    ...(proximaLiberacao ? { proximaLiberacao } : {}),
  };

  return {
    hoje, teto, avanco, executado, pagoConstrucao, comprometidoConstrucao, categorias, custoPorReal, projecao, prazo, caixa, ritmo,
    ...(dataMedicao ? { dataMedicao } : {}),
  };
}
