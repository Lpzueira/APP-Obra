/**
 * Desenhos explicativos do Guia da obra (SVG feito para o app; fora de escala).
 * Só atributos de apresentação: a página não aceita estilos embutidos.
 */

import { DESENHOS_CE } from './desenhos-ce';
import { DESENHOS_FASES } from './desenhos-fases';

const FONTE = 'font-family="-apple-system,Segoe UI,Roboto,sans-serif"';

const LAJE_CORTE = `<svg class="guia-svg" viewBox="0 0 360 290" ${FONTE} font-size="11" role="img" aria-label="Corte da laje treliçada: capa de concreto, malha de ferro sobre espaçadores, isopor entre vigotas com treliça, guia de madeira, escoras e tábuas sob as escoras">
  <rect x="20" y="70" width="320" height="26" fill="#cbd5e1"/>
  <line x1="20" y1="82" x2="340" y2="82" stroke="#b45309" stroke-width="2"/>
  <g fill="#b45309"><circle cx="40" cy="82" r="2.2"/><circle cx="80" cy="82" r="2.2"/><circle cx="120" cy="82" r="2.2"/><circle cx="160" cy="82" r="2.2"/><circle cx="200" cy="82" r="2.2"/><circle cx="240" cy="82" r="2.2"/><circle cx="280" cy="82" r="2.2"/><circle cx="320" cy="82" r="2.2"/></g>
  <g fill="#475569"><rect x="98" y="84" width="6" height="12"/><rect x="258" y="84" width="6" height="12"/></g>
  <g fill="#f8fafc" stroke="#94a3b8"><rect x="58" y="96" width="76" height="52"/><rect x="166" y="96" width="76" height="52"/><rect x="274" y="96" width="66" height="52"/><rect x="20" y="96" width="6" height="52"/></g>
  <g fill="#94a3b8" font-size="10"><text x="82" y="126">EPS</text><text x="190" y="126">EPS</text><text x="294" y="126">EPS</text></g>
  <g fill="#64748b"><rect x="26" y="140" width="40" height="12"/><rect x="134" y="140" width="40" height="12"/><rect x="242" y="140" width="40" height="12"/></g>
  <g fill="#cbd5e1"><rect x="26" y="96" width="32" height="44"/><rect x="134" y="96" width="32" height="44"/><rect x="242" y="96" width="32" height="44"/></g>
  <g stroke="#b45309" stroke-width="1.6" fill="none"><path d="M32 146 L46 100 L60 146"/><path d="M140 146 L154 100 L168 146"/><path d="M248 146 L262 100 L276 146"/></g>
  <rect x="20" y="152" width="320" height="8" fill="#a16207"/>
  <g fill="#a16207"><rect x="70" y="160" width="7" height="88"/><rect x="200" y="160" width="7" height="88"/><rect x="310" y="160" width="7" height="88"/></g>
  <g fill="#78350f"><rect x="56" y="248" width="36" height="7"/><rect x="186" y="248" width="36" height="7"/><rect x="296" y="248" width="36" height="7"/></g>
  <rect x="10" y="255" width="340" height="14" fill="#d6c7a1"/>
  <g stroke="currentColor" stroke-width=".8" fill="none"><path d="M300 76 L300 28"/><path d="M200 82 L200 46"/><path d="M101 96 L101 58"/><path d="M154 112 L154 14"/>
    <line x1="20" y1="200" x2="46" y2="152"/><line x1="140" y1="172" x2="140" y2="160"/><line x1="214" y1="210" x2="207" y2="210"/><line x1="198" y1="241" x2="204" y2="248"/></g>
  <g fill="currentColor"><text x="250" y="24" font-weight="700">Capa de concreto</text>
    <text x="166" y="42" font-weight="700">Malha de ferro</text>
    <text x="62" y="54" font-weight="700">Espaçador</text>
    <text x="110" y="10" font-weight="700">Treliça (ferro)</text>
    <text x="4" y="212" font-weight="700">Vigota</text>
    <text x="96" y="182" font-weight="700">Guia (madeira)</text>
    <text x="216" y="206" font-weight="700">Escora</text><text x="216" y="218">reta e travada</text>
    <text x="94" y="244" font-weight="700">Tábua sob a escora</text></g>
  <text x="10" y="285" fill="#6b7280" font-size="10">Desenho fora de escala · medidas sempre do projeto</text>
</svg>`;

const ESCORA_CERTO = `<svg viewBox="0 0 150 120" role="img" aria-label="Escora reta, travada e apoiada sobre tábua"><rect x="10" y="10" width="130" height="8" fill="#a16207"/><rect x="70" y="18" width="8" height="78" fill="#a16207"/><line x1="40" y1="30" x2="74" y2="70" stroke="#a16207" stroke-width="4"/><rect x="52" y="96" width="44" height="8" fill="#78350f"/><rect x="0" y="104" width="150" height="16" fill="#d6c7a1"/></svg>`;
const ESCORA_ERRADO = `<svg viewBox="0 0 150 120" role="img" aria-label="Escora torta e enterrada na terra"><rect x="10" y="10" width="130" height="8" fill="#a16207"/><rect x="74" y="18" width="8" height="92" fill="#a16207" transform="rotate(8 78 60)"/><rect x="0" y="104" width="150" height="16" fill="#d6c7a1"/><path d="M78 104 q6 6 14 2" stroke="#7c5a2a" stroke-width="2" fill="none"/></svg>`;
const MALHA_CERTO = `<svg viewBox="0 0 150 90" role="img" aria-label="Malha levantada por espaçadores, no meio da capa"><rect x="0" y="20" width="150" height="26" fill="#cbd5e1"/><line x1="0" y1="32" x2="150" y2="32" stroke="#b45309" stroke-width="3"/><rect x="40" y="34" width="6" height="12" fill="#475569"/><rect x="104" y="34" width="6" height="12" fill="#475569"/><rect x="0" y="46" width="150" height="36" fill="#f8fafc" stroke="#94a3b8"/></svg>`;
const MALHA_ERRADO = `<svg viewBox="0 0 150 90" role="img" aria-label="Malha deitada sobre o isopor"><rect x="0" y="20" width="150" height="26" fill="#cbd5e1"/><line x1="0" y1="45" x2="150" y2="45" stroke="#b45309" stroke-width="3"/><rect x="0" y="46" width="150" height="36" fill="#f8fafc" stroke="#94a3b8"/></svg>`;
const EPS_CERTO = `<svg viewBox="0 0 150 90" role="img" aria-label="Blocos de isopor inteiros e encostados entre as vigotas"><g fill="#64748b"><rect x="4" y="60" width="22" height="10"/><rect x="124" y="60" width="22" height="10"/></g><g fill="#f8fafc" stroke="#94a3b8"><rect x="22" y="22" width="52" height="40"/><rect x="74" y="22" width="52" height="40"/></g></svg>`;
const EPS_ERRADO = `<svg viewBox="0 0 150 90" role="img" aria-label="Bloco de isopor quebrado e fresta aberta"><g fill="#64748b"><rect x="4" y="60" width="22" height="10"/><rect x="124" y="60" width="22" height="10"/></g><g fill="#f8fafc" stroke="#94a3b8"><rect x="22" y="22" width="44" height="40"/><path d="M80 22 H126 V62 H92 L86 46 L80 40 Z"/></g><path d="M68 18 V66" stroke="#b91c1c" stroke-width="2" stroke-dasharray="3 3"/></svg>`;

export const DESENHOS: Record<string, string> = {
  'laje-corte': LAJE_CORTE,
  'escora-certo': ESCORA_CERTO,
  'escora-errado': ESCORA_ERRADO,
  'malha-certo': MALHA_CERTO,
  'malha-errado': MALHA_ERRADO,
  'eps-certo': EPS_CERTO,
  'eps-errado': EPS_ERRADO,
  ...DESENHOS_CE,
  ...Object.fromEntries(Object.entries(DESENHOS_FASES).map(([fase, svg]) => [`${fase}-corte`, svg])),
};
