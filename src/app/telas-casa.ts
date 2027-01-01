/**
 * Cartão "Sua casa": o desenho importado pelo dono, pintado conforme a fase do Guia da obra,
 * com linha do tempo até a conclusão prevista (última etapa da CAIXA).
 * As peças do desenho já foram conferidas por validarDesenhoCasa; aqui tudo passa ainda pelo `h`.
 */
import { TOTAL_FASES_CASA, type DataISO, type DesenhoCasa, type FormaCasa, type Projeto } from '../dominio';
import { FASES } from '../guia/conteudo';
import { bruto, h, type Bruto } from './html';
import { faseAtualId } from './telas-guia';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesAno = (d: DataISO) => `${MESES[Number(d.slice(5, 7)) - 1]}/${d.slice(2, 4)}`;
const dataBr = (d: DataISO) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export interface PassoCasa {
  f: number;
  data: DataISO;
  quando: string;
  texto: string;
  marca: string;
}

function somarDiasISO(d: DataISO, dias: number): DataISO {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + Math.round(dias));
  return t.toISOString().slice(0, 10);
}
const diasEntre = (a: DataISO, b: DataISO) => (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000;

/** Data prevista para a casa ficar pronta: a referência da última etapa da CAIXA (ou 6 meses, se não houver). */
export function conclusaoPrevista(p: Projeto, hoje: DataISO): DataISO {
  const datas = p.caixa.etapas.map((e) => e.dataLiberacao ?? e.mesReferencia).filter(Boolean).sort();
  const ultima = datas[datas.length - 1];
  return ultima && ultima > hoje ? ultima : somarDiasISO(hoje, 180);
}

/** Passos da linha do tempo: da fase atual até a casa pronta, com as datas espalhadas até a conclusão. */
export function passosDaCasa(p: Projeto, hoje: DataISO): PassoCasa[] {
  const i0 = Math.max(0, FASES.findIndex((f) => f.id === faseAtualId(p)));
  const fim = conclusaoPrevista(p, hoje);
  const n = TOTAL_FASES_CASA - i0;
  const total = diasEntre(hoje, fim);
  const passos: PassoCasa[] = [];
  for (let k = 0; k <= n; k++) {
    const f = i0 + k;
    const data = k === n ? fim : somarDiasISO(hoje, (total * k) / n);
    const nome = FASES[f]?.nome ?? '';
    passos.push({
      f,
      data,
      quando: k === 0 ? `Hoje · ${dataBr(hoje)}` : k === n ? `${mesAno(data)} · conclusão prevista` : `${mesAno(data)} (previsto)`,
      texto: k === n ? 'Casa pronta ✨' : k === 0 ? `${nome}: em andamento agora.` : `${nome} (previsto).`,
      marca: k === 0 ? 'Hoje' : mesAno(data),
    });
  }
  return passos;
}

/** Legendas da barra: cada mês uma vez só, na posição (%) do dia 1º, sem encostar na vizinha. */
export function marcasDoTempo(passos: PassoCasa[]): { marca: string; pos: number }[] {
  const ESPACO = 14;
  const inicio = passos[0]!.data;
  const fim = passos[passos.length - 1]!.data;
  const marcas = [{ marca: passos[0]!.marca, pos: 0 }];
  if (fim <= inicio) return marcas;
  const total = diasEntre(inicio, fim);
  let [ano, mes] = [Number(inicio.slice(0, 4)), Number(inicio.slice(5, 7))];
  for (;;) {
    mes += 1;
    if (mes > 12) [ano, mes] = [ano + 1, 1];
    const dia1 = `${ano}-${String(mes).padStart(2, '0')}-01`;
    if (dia1.slice(0, 7) >= fim.slice(0, 7)) break;
    const pos = (diasEntre(inicio, dia1) / total) * 100;
    if (pos - marcas[marcas.length - 1]!.pos >= ESPACO && 100 - pos >= ESPACO) marcas.push({ marca: mesAno(dia1), pos });
  }
  return [...marcas, { marca: mesAno(fim), pos: 100 }];
}

/** Classes da cena para uma fase: ok0..okN = prontas, andN = em andamento, ok13 = casa pronta. */
export function classesDaCasa(f: number, opcoes: { proj?: boolean; noite?: boolean } = {}): string {
  const c = ['casa'];
  for (let n = 0; n < Math.min(f, TOTAL_FASES_CASA); n++) c.push(`ok${n}`);
  c.push(f >= TOTAL_FASES_CASA ? `ok${TOTAL_FASES_CASA}` : `and${f}`);
  if (opcoes.proj) c.push('com-proj');
  if (opcoes.noite) c.push('noite');
  return c.join(' ');
}

function classeDaForma(x: FormaCasa): string {
  if (x.anim === 'base') return '';
  if (x.anim === 'andamento') return `andamento a${x.f}`;
  if (x.anim === 'luz') return 'luz';
  if (x.anim === 'proj') return `proj pj${x.f}`;
  return `g ${x.anim} f${x.f}`;
}

/** Monta uma peça com as tags e atributos permitidos (os valores já foram conferidos e ainda são escapados). */
function forma(x: FormaCasa): Bruto {
  const attrs = Object.entries(x.a).map(([k, v]) => h` ${bruto(k)}="${v}"`);
  const cls = classeDaForma(x);
  return h`<${bruto(x.el)}${cls ? h` class="${cls}"` : ''}${attrs}/>`;
}

const DEFS = bruto(`<defs>
<linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fbbe9"/><stop offset="1" stop-color="#e9f2fb"/></linearGradient>
<linearGradient id="ceuN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1430"/><stop offset=".7" stop-color="#2b3a68"/><stop offset="1" stop-color="#5a5f86"/></linearGradient>
<linearGradient id="sol" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".10"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient>
<linearGradient id="portao" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b6661"/><stop offset=".5" stop-color="#57534e"/><stop offset="1" stop-color="#48443f"/></linearGradient>
<radialGradient id="cone" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffe4a8" stop-opacity=".95"/><stop offset=".6" stop-color="#ffd27a" stop-opacity=".25"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<pattern id="tij" width="40" height="20" patternUnits="userSpaceOnUse"><rect width="40" height="20" fill="#efe3d3"/><rect x="1" y="1" width="38" height="8" rx="1" fill="#d98e66"/><rect x="-19" y="11" width="38" height="8" rx="1" fill="#cf8560"/><rect x="21" y="11" width="38" height="8" rx="1" fill="#e19a72"/></pattern>
<pattern id="pedra" width="64" height="40" patternUnits="userSpaceOnUse"><rect width="64" height="40" fill="#e3d8c3"/><rect x="1" y="1" width="62" height="18" fill="#efe7d6"/><rect x="-31" y="21" width="62" height="18" fill="#e8dfcb"/><rect x="33" y="21" width="62" height="18" fill="#f3ecdd"/></pattern>
<pattern id="textura" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#000" opacity=".05"/><circle cx="4" cy="4" r=".6" fill="#fff" opacity=".07"/></pattern>
</defs>`);

/** Estrelas em posições fixas (sem sorteio, para o desenho não mudar a cada tela). */
const ESTRELAS = bruto(
  Array.from({ length: 40 }, (_, i) => {
    const x = (i * 397 + 53) % 1600;
    const y = (i * 151 + 17) % 230;
    const r = 0.8 + ((i * 7) % 5) * 0.4;
    return `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}"/>`;
  }).join(''),
);

/** Peças de um lado da casa: 0 = fachada; 1 em diante = as outras vistas do arquivo. */
function formasDaVista(d: DesenhoCasa, vista: number): FormaCasa[] {
  return (vista > 0 && d.vistas?.[vista - 1]?.formas) || d.formas;
}

export function cenaDaCasa(d: DesenhoCasa, f: number, id = 'casa-svg', vista = 0): Bruto {
  const formas = formasDaVista(d, vista);
  const luzes = formas.filter((x) => x.anim === 'luz');
  const resto = formas.filter((x) => x.anim !== 'luz');
  const topoSombra = vista > 0 && d.vistas?.[vista - 1] ? 0 : 230; // nas vistas do alto não há céu: a noite escurece a cena toda
  return h`<svg class="${classesDaCasa(f)}" id="${id}" viewBox="0 0 1600 900" role="img" aria-label="Desenho da casa com o andamento da obra">
    ${DEFS}
    <rect width="1600" height="900" fill="url(#ceu)"/>
    <rect class="ceu-noite" width="1600" height="900" fill="url(#ceuN)"/>
    <g class="estrelas" fill="#fff">${ESTRELAS}</g>
    ${resto.map(forma)}
    <rect class="sombra-noite" x="0" y="${topoSombra}" width="1600" height="${900 - topoSombra}" fill="#0b1430"/>
    ${luzes.map(forma)}
  </svg>`;
}

/** Cartão da tela inicial. Sem desenho importado, não aparece. */
export function cartaoCasa(p: Projeto, hoje: DataISO, verProjetado: boolean, vista = 0): Bruto {
  const d = p.desenhoCasa;
  if (!d) return h``;
  const passos = passosDaCasa(p, hoje);
  const p0 = passos[0]!;
  const luzes = d.formas.filter((x) => x.anim === 'luz').map((x) => forma({ ...x, anim: 'base' }));
  const marcas = marcasDoTempo(passos);
  return h`<section class="card cartao-casa" aria-labelledby="t-casa">
    <h2 id="t-casa">🏡 Sua casa</h2>
    <p class="sub" id="casa-quando">${p0.quando}</p>
    <div class="palco-casa" id="casa-palco">
      <div id="casa-cena">${cenaDaCasa(d, p0.f, 'casa-svg', vista)}</div>
      ${
        d.foto
          ? h`<img class="casa-foto" src="${d.foto}" alt="Imagem do projeto da casa pronta">
      <svg class="casa-foto-noite" viewBox="0 0 1600 900" aria-hidden="true">
        <rect class="escuro" width="1600" height="900" fill="#14203f"/>
        <g class="estrelas" fill="#fff">${ESTRELAS}</g>${luzes}</svg>`
          : ''
      }
    </div>
    ${
      d.vistas?.length
        ? h`<div class="casa-vistas" role="group" aria-label="Lado da casa">${['Fachada', ...d.vistas.map((v) => v.nome)].map(
            (nome, i) => h`<button class="chip-b ${i === vista ? 'ativo' : ''}" data-acao="casa-vista" data-vista="${String(i)}" aria-pressed="${i === vista}">${nome}</button>`,
          )}</div>`
        : ''
    }
    <input type="range" id="casa-tempo" min="0" max="${passos.length - 1}" value="0" step="1" aria-label="Linha do tempo da obra">
    <svg class="casa-marcas" aria-hidden="true">${marcas.map(
      (x) => h`<text x="${x.pos.toFixed(1)}%" y="12" text-anchor="${x.pos === 0 ? 'start' : x.pos === 100 ? 'end' : 'middle'}">${x.marca}</text>`,
    )}</svg>
    <p class="casa-status" id="casa-status" aria-live="polite">${p0.texto}</p>
    <ol class="oculto-total" id="casa-passos">${passos.map((x) => h`<li data-f="${x.f}" data-quando="${x.quando}" data-texto="${x.texto}"></li>`)}</ol>
    <div class="casa-botoes" id="casa-botoes">
      <button class="chip-b" data-acao="casa-ver" data-ver="desenho">Desenho</button>
      ${d.foto ? h`<button class="chip-b" data-acao="casa-ver" data-ver="foto">Projeto</button>` : ''}
      <button class="chip-b" data-acao="casa-ver" data-ver="noite">🌙 Noite</button>
    </div>
    <label class="casa-chk"><input type="checkbox" id="casa-proj" ${verProjetado ? bruto('checked') : ''}> Mostrar o projetado (tracejado)</label>
  </section>`;
}

/** Tela Mais → Desenho da casa. */
export function telaDesenhoCasa(p: Projeto, hoje: DataISO): Bruto {
  const d = p.desenhoCasa;
  return h`<header class="title"><h1>Desenho da casa</h1></header>
  <section class="card">
    ${
      d
        ? h`<p class="texto">O desenho da sua casa está guardado neste iPhone. Ele aparece na tela inicial e muda conforme a fase do Guia da obra.</p>
      <div class="palco-casa">${cenaDaCasa(d, TOTAL_FASES_CASA, 'casa-svg-mini')}</div>
      <p class="note">Conclusão prevista: ${mesAno(conclusaoPrevista(p, hoje))}. ${d.foto ? 'Tem a imagem do projeto.' : 'Sem imagem do projeto.'}${d.vistas?.length ? ` Lados: Fachada, ${d.vistas.map((v) => v.nome).join(', ')}.` : ''}</p>`
        : h`<p class="texto">Importe o arquivo do desenho da sua casa (termina em .json). Você só precisa fazer isso uma vez.</p>`
    }
    <div class="alert a-ok"><span class="e" aria-hidden="true">🔒</span><span>O desenho fica só neste iPhone, protegido pela senha, e vai junto no backup. Ele não é enviado para a internet.</span></div>
    <label class="btn ${d ? 'sec' : ''}" for="arquivo-casa">${d ? 'Trocar o desenho' : 'Importar o desenho da casa'}</label>
    <input id="arquivo-casa" type="file" accept=".json,application/json" class="oculto">
    ${d ? h`<button class="btn perigo" data-acao="casa-remover">Remover o desenho</button>` : ''}
  </section>
  <button class="btn sec" data-acao="mais">Voltar</button>`;
}
