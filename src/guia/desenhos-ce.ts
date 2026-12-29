/**
 * Pares "certo × errado" das fases do Guia da obra (além da laje). SVG próprio, sem texto,
 * fora de escala. Só atributos de apresentação: a página não aceita estilos embutidos.
 */

const C = {
  concreto: '#cbd5e1', ferro: '#b45309', madeira: '#a16207', terra: '#d6c7a1', tijolo: '#e2a27c', junta: '#f5efe6',
  borda: '#94a3b8', agua: '#3b82f6', manta: '#1e3a8a', argamassa: '#e5e7eb', escuro: '#475569', ruim: '#dc2626', parede: '#f1f5f9',
};

const svg = (alt: string, corpo: string, h = 90) => `<svg viewBox="0 0 150 ${h}" role="img" aria-label="${alt}">${corpo}</svg>`;
const gota = (x: number, y: number) => `<path d="M${x} ${y} q3 5 0 7 q-3 -2 0 -7 Z" fill="${C.agua}"/>`;
/** Seta da água, de (x1,y1) até (x2,y2), com a ponta desenhada (sem marcadores). */
function seta(x1: number, y1: number, x2: number, y2: number): string {
  const a = Math.atan2(y2 - y1, x2 - x1), p = (ang: number) => `${(x2 - 6 * Math.cos(a + ang)).toFixed(1)} ${(y2 - 6 * Math.sin(a + ang)).toFixed(1)}`;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.agua}" stroke-width="2"/><path d="M${x2} ${y2} L${p(0.5)} L${p(-0.5)} Z" fill="${C.agua}"/>`;
}

function tijolos(x: number, y: number, w: number, h: number, desencontrado = true, alt = 12, comp = 30): string {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.junta}"/>`;
  for (let i = 0, yy = y; yy < y + h - 1; i++, yy += alt) {
    const d = desencontrado && i % 2 ? comp / 2 : 0;
    for (let xx = x - d; xx < x + w; xx += comp) {
      const a = Math.max(x, xx + 1), b = Math.min(x + w, xx + comp - 1);
      if (b > a) s += `<rect x="${a}" y="${yy + 1}" width="${b - a}" height="${Math.min(alt - 2, y + h - yy - 1)}" fill="${C.tijolo}"/>`;
    }
  }
  return s;
}

const FUN_FERRO_CERTO = svg('Ferragem da sapata afastada da terra por espaçadores',
  `<rect x="0" y="20" width="150" height="70" fill="${C.terra}"/><rect x="20" y="30" width="110" height="44" fill="${C.concreto}"/>
  <rect x="30" y="74" width="90" height="6" fill="#94a3b8"/>
  <g fill="${C.escuro}"><rect x="40" y="64" width="6" height="10"/><rect x="104" y="64" width="6" height="10"/></g>
  <line x1="26" y1="62" x2="124" y2="62" stroke="${C.ferro}" stroke-width="3"/>`);
const FUN_FERRO_ERRADO = svg('Ferragem encostada direto na terra, sem espaçadores',
  `<rect x="0" y="20" width="150" height="70" fill="${C.terra}"/><rect x="20" y="30" width="110" height="44" fill="${C.concreto}"/>
  <line x1="26" y1="74" x2="124" y2="74" stroke="${C.ferro}" stroke-width="3"/>
  <g fill="${C.ruim}"><circle cx="50" cy="77" r="2"/><circle cx="80" cy="77" r="2"/><circle cx="110" cy="77" r="2"/></g>`);

const FUN_IMPER_CERTO = svg('Viga baldrame impermeabilizada no topo e nas laterais, parede seca',
  `<rect x="0" y="62" width="150" height="28" fill="${C.terra}"/>${tijolos(45, 6, 60, 42)}
  <rect x="45" y="48" width="60" height="30" fill="${C.concreto}"/>
  <path d="M43 78 V46 H107 V78" stroke="${C.manta}" stroke-width="3" fill="none"/>`);
const FUN_IMPER_ERRADO = svg('Viga baldrame sem impermeabilização, umidade subindo e manchando a parede',
  `<rect x="0" y="62" width="150" height="28" fill="${C.terra}"/>${tijolos(45, 6, 60, 42)}
  <rect x="45" y="48" width="60" height="30" fill="${C.concreto}"/>
  <path d="M45 48 q15 -18 30 -10 q15 -14 30 0 V48 Z" fill="#78716c" opacity=".45"/>
  ${gota(60, 52)}${gota(90, 56)}${gota(75, 64)}`);

const ALV_JUNTAS_CERTO = svg('Tijolos desencontrados, com as juntas amarradas', tijolos(10, 10, 130, 72, true));
const ALV_JUNTAS_ERRADO = svg('Tijolos com as juntas verticais alinhadas, sem amarração', tijolos(10, 10, 130, 72, false));

const ALV_VERGA_CERTO = svg('Verga e contraverga passando das laterais da janela',
  `${tijolos(5, 5, 140, 80)}<rect x="45" y="30" width="60" height="28" fill="#e0f2fe" stroke="${C.borda}"/>
  <rect x="25" y="22" width="100" height="8" fill="${C.concreto}"/><rect x="25" y="58" width="100" height="7" fill="${C.concreto}"/>`);
const ALV_VERGA_ERRADO = svg('Janela sem verga e sem contraverga, com trinca saindo do canto',
  `${tijolos(5, 5, 140, 80)}<rect x="45" y="30" width="60" height="28" fill="#e0f2fe" stroke="${C.borda}"/>
  <path d="M105 30 L113 22 L118 18 L126 8 M45 58 L37 66 L32 72 L24 82" stroke="${C.ruim}" stroke-width="2.2" fill="none"/>`);

const TEL_CALHA_CERTO = svg('Calha inclinada até a descida, a água escoa',
  `<path d="M10 30 L130 46" stroke="${C.escuro}" stroke-width="10"/><rect x="124" y="44" width="10" height="40" fill="${C.escuro}"/>
  ${seta(30, 22, 110, 33)}${gota(127, 70)}`);
const TEL_CALHA_ERRADO = svg('Calha com barriga, água parada no meio',
  `<path d="M10 34 Q70 60 130 34" stroke="${C.escuro}" stroke-width="10" fill="none"/><rect x="124" y="34" width="10" height="50" fill="${C.escuro}"/>
  <path d="M50 45 Q70 52 90 45" stroke="${C.agua}" stroke-width="5" fill="none"/>`);

const INS_CAIMENTO_CERTO = svg('Cano de esgoto reto e com caimento constante',
  `<rect x="0" y="0" width="150" height="90" fill="${C.terra}"/><path d="M10 30 L140 56" stroke="#9ca3af" stroke-width="12"/>${seta(30, 22, 110, 38)}`);
const INS_CAIMENTO_ERRADO = svg('Cano de esgoto com barriga, onde a sujeira acumula',
  `<rect x="0" y="0" width="150" height="90" fill="${C.terra}"/><path d="M10 34 Q70 80 140 40" stroke="#9ca3af" stroke-width="12" fill="none"/>
  <path d="M52 52 Q70 62 90 54" stroke="#78350f" stroke-width="5" fill="none"/>`);

const tomada = (fios: string) => `<rect x="0" y="0" width="150" height="90" fill="${C.argamassa}"/>${fios}
  <rect x="52" y="22" width="46" height="46" rx="6" fill="#fff" stroke="${C.escuro}" stroke-width="2"/>
  <g fill="${C.escuro}"><circle cx="68" cy="40" r="3"/><circle cx="82" cy="40" r="3"/><circle cx="75" cy="54" r="3"/></g>`;
const INS_TERRA_CERTO = svg('Tomada com os três fios ligados, incluindo o terra verde',
  tomada(`<g stroke-width="4" fill="none"><path d="M68 40 Q60 70 40 88" stroke="#7c2d12"/><path d="M82 40 Q90 70 110 88" stroke="#2563eb"/><path d="M75 54 V88" stroke="#16a34a"/></g>`));
const INS_TERRA_ERRADO = svg('Tomada sem o fio terra ligado',
  tomada(`<g stroke-width="4" fill="none"><path d="M68 40 Q60 70 40 88" stroke="#7c2d12"/><path d="M82 40 Q90 70 110 88" stroke="#2563eb"/></g>`) +
  `<circle cx="75" cy="54" r="8" stroke="${C.ruim}" stroke-width="2" fill="none"/>`);

const canto = (manta: string, extra = '') => `${tijolos(8, 4, 26, 70)}<rect x="8" y="74" width="140" height="14" fill="${C.concreto}"/>
  <rect x="34" y="66" width="114" height="8" fill="${C.argamassa}"/>${manta}${extra}`;
const IMP_RODAPE_CERTO = svg('Manta impermeável cobrindo o chão e subindo pela parede',
  canto(`<path d="M36 26 V70 q0 4 4 4 H148" stroke="${C.manta}" stroke-width="3" fill="none"/>`));
const IMP_RODAPE_ERRADO = svg('Manta só no chão, água entrando pela parede',
  canto(`<path d="M40 74 H148" stroke="${C.manta}" stroke-width="3" fill="none"/>`, `<path d="M12 74 q6 -20 18 -30 V74 Z" fill="#78716c" opacity=".45"/>${gota(40, 60)}${gota(46, 66)}`));

const REB_REGUA_CERTO = svg('Régua de 2 metros encostada em toda a parede, sem frestas',
  `<rect x="10" y="10" width="130" height="34" fill="${C.argamassa}"/><rect x="10" y="44" width="130" height="7" fill="${C.madeira}"/>`);
const REB_REGUA_ERRADO = svg('Parede ondulada, com frestas embaixo da régua',
  `<path d="M10 10 H140 V40 Q120 34 100 42 Q80 48 60 38 Q40 32 10 42 Z" fill="${C.argamassa}"/>
  <rect x="10" y="44" width="130" height="7" fill="${C.madeira}"/>
  <g fill="${C.ruim}"><path d="M30 42 l4 -4 l4 4 Z"/><path d="M58 40 l4 -4 l4 4 Z"/><path d="M112 39 l4 -4 l4 4 Z"/></g>`, 60);

const CON_CAIMENTO_CERTO = svg('Piso com caimento: a água corre toda para o ralo',
  `<path d="M5 50 L120 64 L145 64 L145 80 L5 80 Z" fill="${C.argamassa}"/><rect x="5" y="80" width="140" height="8" fill="${C.concreto}"/>
  <rect x="118" y="62" width="16" height="22" fill="#9ca3af"/>${seta(20, 42, 110, 54)}`);
const CON_CAIMENTO_ERRADO = svg('Piso sem caimento: a água empoça longe do ralo',
  `<path d="M5 58 Q50 70 90 58 L145 52 L145 80 L5 80 Z" fill="${C.argamassa}"/><rect x="5" y="80" width="140" height="8" fill="${C.concreto}"/>
  <rect x="124" y="50" width="16" height="34" fill="#9ca3af"/><path d="M28 60 Q50 67 72 60" stroke="${C.agua}" stroke-width="5" fill="none"/>`);

const REV_DUPLA_CERTO = svg('Argamassa preenchendo toda a peça, sem vazios',
  `<rect x="5" y="56" width="140" height="24" fill="${C.argamassa}"/><rect x="15" y="44" width="120" height="12" fill="#9ca3af"/>
  <rect x="15" y="30" width="120" height="14" fill="#e7e5e4" stroke="#a8a29e"/>`);
const REV_DUPLA_ERRADO = svg('Argamassa em bolotas, deixando vazios embaixo da peça (fica oco)',
  `<rect x="5" y="56" width="140" height="24" fill="${C.argamassa}"/>
  <g fill="#9ca3af"><ellipse cx="30" cy="51" rx="12" ry="6"/><ellipse cx="75" cy="51" rx="12" ry="6"/><ellipse cx="120" cy="51" rx="12" ry="6"/></g>
  <rect x="15" y="30" width="120" height="14" fill="#e7e5e4" stroke="#a8a29e"/>
  <g fill="${C.ruim}"><circle cx="52" cy="51" r="2"/><circle cx="97" cy="51" r="2"/></g>`);

const placas = (xs: number[][]) => `<rect x="5" y="5" width="140" height="80" fill="#a8a29e"/>` +
  xs.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f5f5f4"/>`).join('');
const REV_JUNTAS_CERTO = svg('Juntas iguais e alinhadas',
  placas([[8, 8, 42, 36], [54, 8, 42, 36], [100, 8, 42, 36], [8, 48, 42, 34], [54, 48, 42, 34], [100, 48, 42, 34]]));
const REV_JUNTAS_ERRADO = svg('Juntas de larguras diferentes e desalinhadas',
  placas([[8, 8, 44, 38], [57, 6, 38, 37], [98, 9, 44, 34], [8, 51, 40, 31], [52, 47, 46, 35], [104, 46, 38, 36]]));

const janela = (peitoril: string, agua: string, extra = '') => `${tijolos(30, 4, 50, 20)}${tijolos(30, 56, 50, 32)}
  <rect x="40" y="24" width="14" height="30" fill="#e0f2fe" stroke="${C.escuro}" stroke-width="1.5"/>${peitoril}${extra}${agua}`;
const ESQ_PEITORIL_CERTO = svg('Peitoril com caimento para fora e pingadeira: a água pinga longe da parede',
  janela(`<path d="M28 52 L104 58 L104 63 L28 57 Z" fill="${C.concreto}"/><path d="M96 63 h6" stroke="#fff" stroke-width="2"/>`,
    `${gota(110, 66)}${gota(112, 78)}`));
const ESQ_PEITORIL_ERRADO = svg('Peitoril reto, sem pingadeira: a água escorre e mancha a parede',
  janela(`<rect x="28" y="52" width="58" height="5" fill="${C.concreto}"/>`,
    `<path d="M82 57 Q84 70 80 88" stroke="${C.agua}" stroke-width="2.5" fill="none"/>`, `<rect x="70" y="58" width="12" height="30" fill="#78716c" opacity=".45"/>`));

const vaso = (base: string) => `<rect x="0" y="0" width="150" height="72" fill="${C.argamassa}"/><rect x="0" y="72" width="150" height="18" fill="${C.concreto}"/>
  <rect x="34" y="14" width="22" height="34" fill="#fff" stroke="${C.escuro}" stroke-width="1.5"/>
  <path d="M42 72 V48 h56 q8 0 8 10 q0 12 -24 14 Z" fill="#fff" stroke="${C.escuro}" stroke-width="1.5"/>${base}`;
const LOU_VASO_CERTO = svg('Vaso firme, preso com parafusos e anel de vedação, sem vazamento',
  vaso(`<g fill="${C.escuro}"><rect x="46" y="68" width="3" height="8"/><rect x="92" y="68" width="3" height="8"/></g><ellipse cx="68" cy="73" rx="12" ry="3" fill="#fbbf24"/>`));
const LOU_VASO_ERRADO = svg('Vaso solto, sem vedação, vazando no pé',
  vaso(`<path d="M38 78 q30 6 70 0" stroke="${C.agua}" stroke-width="4" fill="none"/>${gota(110, 70)}${gota(32, 72)}`) +
  `<path d="M112 40 l6 -4 M114 48 l7 0" stroke="${C.ruim}" stroke-width="2"/>`);

const PIN_LUZ_CERTO = svg('Com a lanterna de lado, a parede lisa aparece uniforme',
  `<rect x="10" y="10" width="100" height="70" fill="#f5f5f4"/><path d="M140 70 L110 10 L110 80 Z" fill="#fde68a" opacity=".6"/>
  <rect x="132" y="66" width="14" height="10" rx="2" fill="${C.escuro}"/>`);
const PIN_LUZ_ERRADO = svg('Com a lanterna de lado, aparecem ondas e manchas na parede',
  `<rect x="10" y="10" width="100" height="70" fill="#f5f5f4"/>
  <g fill="#a8a29e" opacity=".55"><path d="M20 20 q20 8 40 0 q20 -8 40 0 v4 q-20 -8 -40 0 q-20 8 -40 0 Z"/><path d="M20 44 q20 8 40 0 q20 -8 40 0 v4 q-20 -8 -40 0 q-20 8 -40 0 Z"/><ellipse cx="44" cy="66" rx="12" ry="5"/></g>
  <path d="M140 70 L110 10 L110 80 Z" fill="#fde68a" opacity=".6"/><rect x="132" y="66" width="14" height="10" rx="2" fill="${C.escuro}"/>`);

const chapa = `<rect x="5" y="40" width="140" height="14" fill="#fde68a"/><rect x="5" y="54" width="140" height="3" fill="#9ca3af"/>`;
const TEL_PARAFUSO_CERTO = svg('Parafuso reto, com a arruela de vedação encostada e a chapa da telha lisa',
  `${chapa}<rect x="5" y="36" width="140" height="4" fill="#b91c1c"/>
  <rect x="73" y="22" width="4" height="40" fill="#111827"/><rect x="66" y="18" width="18" height="6" fill="#475569"/><rect x="64" y="31" width="22" height="5" rx="2" fill="#111827"/>`);
const TEL_PARAFUSO_ERRADO = svg('Parafuso torto e apertado demais: a chapa amassa e a água entra',
  `${chapa}<path d="M5 36 H55 Q75 48 95 36 H145 V40 H95 Q75 52 55 40 H5 Z" fill="#b91c1c"/>
  <g transform="rotate(18 75 40)"><rect x="73" y="18" width="4" height="44" fill="#111827"/><rect x="66" y="14" width="18" height="6" fill="#475569"/></g>
  ${gota(70, 50)}${gota(82, 58)}`);

export const DESENHOS_CE: Record<string, string> = {
  'fun-ferro-certo': FUN_FERRO_CERTO, 'fun-ferro-errado': FUN_FERRO_ERRADO,
  'fun-imper-certo': FUN_IMPER_CERTO, 'fun-imper-errado': FUN_IMPER_ERRADO,
  'alv-juntas-certo': ALV_JUNTAS_CERTO, 'alv-juntas-errado': ALV_JUNTAS_ERRADO,
  'alv-verga-certo': ALV_VERGA_CERTO, 'alv-verga-errado': ALV_VERGA_ERRADO,
  'tel-parafuso-certo': TEL_PARAFUSO_CERTO, 'tel-parafuso-errado': TEL_PARAFUSO_ERRADO,
  'tel-calha-certo': TEL_CALHA_CERTO, 'tel-calha-errado': TEL_CALHA_ERRADO,
  'ins-caimento-certo': INS_CAIMENTO_CERTO, 'ins-caimento-errado': INS_CAIMENTO_ERRADO,
  'ins-terra-certo': INS_TERRA_CERTO, 'ins-terra-errado': INS_TERRA_ERRADO,
  'imp-rodape-certo': IMP_RODAPE_CERTO, 'imp-rodape-errado': IMP_RODAPE_ERRADO,
  'reb-regua-certo': REB_REGUA_CERTO, 'reb-regua-errado': REB_REGUA_ERRADO,
  'con-caimento-certo': CON_CAIMENTO_CERTO, 'con-caimento-errado': CON_CAIMENTO_ERRADO,
  'rev-dupla-certo': REV_DUPLA_CERTO, 'rev-dupla-errado': REV_DUPLA_ERRADO,
  'rev-juntas-certo': REV_JUNTAS_CERTO, 'rev-juntas-errado': REV_JUNTAS_ERRADO,
  'esq-peitoril-certo': ESQ_PEITORIL_CERTO, 'esq-peitoril-errado': ESQ_PEITORIL_ERRADO,
  'lou-vaso-certo': LOU_VASO_CERTO, 'lou-vaso-errado': LOU_VASO_ERRADO,
  'pin-luz-certo': PIN_LUZ_CERTO, 'pin-luz-errado': PIN_LUZ_ERRADO,
};
