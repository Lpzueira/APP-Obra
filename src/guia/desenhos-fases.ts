/**
 * Desenhos explicativos das fases do Guia da obra (além da laje). SVG próprio, fora de escala.
 * Só atributos de apresentação: a página não aceita estilos embutidos.
 */

const FONTE = 'font-family="-apple-system,Segoe UI,Roboto,sans-serif"';
const C = {
  concreto: '#cbd5e1', ferro: '#b45309', madeira: '#a16207', terra: '#d6c7a1', tijolo: '#e2a27c', junta: '#f5efe6',
  eps: '#f8fafc', borda: '#94a3b8', agua: '#60a5fa', manta: '#1e3a8a', argamassa: '#e5e7eb', escuro: '#475569', telha: '#c2410c',
};

/** Texto do rótulo (negrito) e uma segunda linha opcional. */
const r = (x: number, y: number, t: string, sub?: string, anchor = 'start') =>
  `<text x="${x}" y="${y}" font-weight="700" text-anchor="${anchor}">${t}</text>` +
  (sub ? `<text x="${x}" y="${y + 12}" text-anchor="${anchor}">${sub}</text>` : '');
const l = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const rodape = (y: number) => `<text x="10" y="${y}" fill="#6b7280" font-size="10">Desenho fora de escala · medidas sempre do projeto</text>`;

function svg(alt: string, altura: number, corpo: string, linhas: string, textos: string): string {
  return `<svg class="guia-svg" viewBox="0 0 360 ${altura}" ${FONTE} font-size="11" role="img" aria-label="${alt}">${corpo}
  <g stroke="currentColor" stroke-width=".8" fill="none">${linhas}</g>
  <g fill="currentColor">${textos}</g>${rodape(altura - 5)}</svg>`;
}

/** Fiadas de tijolo desencontradas dentro de um retângulo. */
function tijolos(x: number, y: number, w: number, h: number, alt = 12, comp = 30): string {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.junta}"/>`;
  for (let i = 0, yy = y; yy < y + h - 1; i++, yy += alt) {
    const desloc = i % 2 ? comp / 2 : 0;
    for (let xx = x - desloc; xx < x + w; xx += comp) {
      const a = Math.max(x, xx + 1), b = Math.min(x + w, xx + comp - 1);
      if (b > a) s += `<rect x="${a}" y="${yy + 1}" width="${b - a}" height="${Math.min(alt - 2, y + h - yy - 1)}" fill="${C.tijolo}"/>`;
    }
  }
  return s;
}

// ------------------------------------------------------------------ fundação
const FUNDACAO = svg(
  'Corte da fundação: sapata sobre lastro, pilar de arranque, viga baldrame impermeabilizada e aterro compactado',
  305,
  `<rect x="0" y="120" width="360" height="160" fill="${C.terra}"/>
  <g fill="#c9b88f"><rect x="190" y="128" width="170" height="10"/><rect x="190" y="142" width="170" height="10"/><rect x="190" y="156" width="170" height="10"/></g>
  <rect x="60" y="246" width="120" height="8" fill="#94a3b8"/>
  <path d="M64 246 L176 246 L176 226 L134 206 L106 206 L64 226 Z" fill="${C.concreto}"/>
  <g stroke="${C.ferro}" stroke-width="2"><line x1="70" y1="240" x2="170" y2="240"/><line x1="112" y1="60" x2="112" y2="240"/><line x1="128" y1="60" x2="128" y2="240"/></g>
  <rect x="104" y="60" width="32" height="60" fill="${C.concreto}" opacity=".7"/>
  <rect x="104" y="120" width="32" height="86" fill="${C.concreto}"/>
  <rect x="20" y="104" width="320" height="22" fill="${C.concreto}"/>
  <path d="M20 103 H340 M20 103 V126 M340 103 V126" stroke="${C.manta}" stroke-width="3" fill="none"/>
  <g stroke="${C.ferro}" stroke-width="1.6"><line x1="24" y1="109" x2="336" y2="109"/><line x1="24" y1="121" x2="336" y2="121"/></g>`,
  l(150, 70, 136, 80) + l(250, 82, 250, 103) + l(300, 140, 300, 126) + l(200, 222, 176, 230) + l(200, 262, 180, 250) + l(290, 180, 290, 168),
  r(152, 70, 'Pilar', 'ferros de espera') + r(220, 62, 'Impermeabilização', 'no topo e nas laterais') +
  r(346, 152, 'Viga baldrame', '', 'end') + r(202, 220, 'Sapata', 'ferragem com espaçadores') +
  r(202, 266, 'Lastro', 'concreto magro') + r(236, 192, 'Aterro compactado', 'em camadas'),
);

// ------------------------------------------------------------------ alvenaria
const ALVENARIA = svg(
  'Parede de tijolos entre pilares, com viga em cima, verga e contraverga na janela, verga na porta e ferro amarrando a parede ao pilar',
  305,
  `${tijolos(40, 60, 280, 180)}
  <rect x="20" y="40" width="20" height="200" fill="${C.concreto}"/><rect x="320" y="40" width="20" height="200" fill="${C.concreto}"/>
  <rect x="20" y="40" width="320" height="20" fill="${C.concreto}"/>
  <rect x="80" y="120" width="80" height="54" fill="#e0f2fe" stroke="${C.borda}"/>
  <rect x="50" y="108" width="140" height="12" fill="${C.concreto}"/><rect x="50" y="174" width="140" height="10" fill="${C.concreto}"/>
  <rect x="230" y="120" width="50" height="120" fill="#fef3c7" stroke="${C.borda}"/>
  <rect x="210" y="108" width="90" height="12" fill="${C.concreto}"/>
  <g stroke="${C.ferro}" stroke-width="2"><line x1="30" y1="90" x2="70" y2="90"/><line x1="30" y1="150" x2="70" y2="150"/><line x1="30" y1="210" x2="70" y2="210"/></g>
  <rect x="40" y="60" width="280" height="3" fill="#fff"/>
  <rect x="0" y="240" width="360" height="16" fill="${C.terra}"/>`,
  l(130, 30, 130, 40) + l(30, 28, 30, 40) + l(120, 264, 120, 184) + l(255, 264, 255, 114) + l(100, 100, 100, 114) + l(64, 76, 54, 90) + l(300, 30, 300, 61) + `<path d="M50 222 H80 M50 219 V225 M80 219 V225"/>`,
  r(110, 26, 'Viga (cinta)') + r(36, 26, 'Pilar', '', 'end').replace('x="36"', 'x="36"') + r(104, 98, 'Verga') + r(70, 276, 'Contraverga') + r(222, 276, 'Verga da porta') +
  r(68, 76, 'Ferro amarrando ao pilar') + r(346, 26, 'Encunhamento por último', '', 'end') + r(84, 226, '~30 cm entre ferros').replace('font-weight="700"', ''),
);

// ------------------------------------------------------------------ telhado
const TELHADO = svg(
  'Corte do telhado metálico: laje, apoio chumbado, viga metálica, terças metálicas, telha sanduíche com isolante no meio presa com parafusos de vedação, rufo junto à parede e calha no beiral',
  275,
  `<rect x="20" y="200" width="300" height="14" fill="${C.concreto}"/>
  ${tijolos(20, 214, 300, 36)}
  <rect x="300" y="60" width="24" height="154" fill="${C.concreto}"/>
  <rect x="150" y="122" width="8" height="78" fill="${C.escuro}"/><rect x="142" y="194" width="24" height="6" fill="${C.escuro}"/>
  <path d="M30 192 L296 82" stroke="${C.escuro}" stroke-width="7"/>
  ${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<rect x="${44 + i * 28}" y="${174 - i * 11.6}" width="7" height="9" fill="#64748b" stroke="#334155" stroke-width=".8" transform="rotate(-22.5 ${47 + i * 28} ${178 - i * 11.6})"/>`).join('')}
  <g transform="rotate(-22.5 160 140)"><rect x="6" y="114" width="306" height="13" fill="#fde68a"/><rect x="6" y="111" width="306" height="3" fill="#b91c1c"/><rect x="6" y="127" width="306" height="2.5" fill="#9ca3af"/>
  ${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<rect x="${44 + i * 30.4}" y="105" width="2" height="9" fill="#111827"/><rect x="${41 + i * 30.4}" y="108" width="8" height="2.4" fill="#111827"/>`).join('')}</g>
  <path d="M286 72 L300 66 L300 80" stroke="${C.escuro}" stroke-width="3" fill="none"/>
  <path d="M6 196 v10 h16 v-10" stroke="${C.escuro}" stroke-width="2.5" fill="#e2e8f0"/>
  <path d="M60 160 a40 40 0 0 1 10 -22" stroke="currentColor" stroke-width=".8" fill="none"/>`,
  l(120, 50, 132, 112) + l(238, 140, 244, 106) + l(196, 168, 212, 112) + l(318, 44, 300, 70) + l(26, 226, 14, 206) + l(176, 236, 156, 198) + l(250, 58, 236, 80),
  r(56, 38, 'Telha sanduíche', 'chapa + isolante + chapa') + r(226, 152, 'Viga metálica') + r(170, 178, 'Terças metálicas') +
  r(356, 40, 'Rufo', '', 'end') + r(28, 236, 'Calha', 'com caimento') + r(180, 246, 'Apoio chumbado') + r(4, 112, 'Inclinação mínima', 'do fabricante da telha') +
  r(214, 28, 'Parafuso com', 'arruela de vedação').replace('x="214" y="28"', 'x="214" y="42"').replace('x="214" y="40"', 'x="214" y="54"'),
);

// ------------------------------------------------------------------ elétrica e hidráulica
const INSTALACOES = svg(
  'Parede com quadro de disjuntores, conduítes até tomada e interruptor, e piso com tubo de esgoto em caimento até a caixa de inspeção, ralo sifonado e tubo de ventilação',
  300,
  `<rect x="10" y="20" width="200" height="190" fill="${C.argamassa}"/>
  <rect x="24" y="36" width="44" height="58" fill="#fff" stroke="${C.escuro}" stroke-width="2"/>
  <g fill="${C.escuro}"><rect x="30" y="44" width="6" height="14"/><rect x="40" y="44" width="6" height="14"/><rect x="50" y="44" width="6" height="14"/><rect x="30" y="66" width="12" height="14" fill="#16a34a"/><rect x="48" y="66" width="12" height="14" fill="#ea580c"/></g>
  <path d="M68 50 H150 V176 M68 60 H110 V108" stroke="#f59e0b" stroke-width="4" fill="none"/>
  <rect x="140" y="176" width="20" height="18" fill="#fff" stroke="${C.escuro}"/><circle cx="146" cy="185" r="1.6" fill="${C.escuro}"/><circle cx="154" cy="185" r="1.6" fill="${C.escuro}"/><circle cx="150" cy="190" r="1.6" fill="#16a34a"/>
  <rect x="100" y="108" width="20" height="24" fill="#fff" stroke="${C.escuro}"/><rect x="106" y="114" width="8" height="12" fill="${C.escuro}"/>
  <rect x="0" y="210" width="360" height="12" fill="${C.concreto}"/><rect x="0" y="222" width="360" height="58" fill="${C.terra}"/>
  <path d="M230 236 L330 252" stroke="#9ca3af" stroke-width="10"/>
  <rect x="326" y="240" width="30" height="30" fill="${C.concreto}" stroke="${C.escuro}"/>
  <rect x="222" y="214" width="16" height="22" fill="#9ca3af"/><rect x="218" y="208" width="24" height="5" fill="${C.escuro}"/>
  <rect x="337" y="40" width="8" height="200" fill="#9ca3af"/>
  <path d="M248 260 l30 4.8" stroke="${C.manta}" stroke-width="1.5" marker-end="url(#seta)"/>
  <defs><marker id="seta" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill="${C.manta}"/></marker></defs>`,
  l(80, 30, 64, 40) + l(126, 146, 118, 132) + l(136, 200, 140, 192) + l(160, 66, 150, 76) + l(240, 196, 232, 208) + l(330, 30, 340, 40),
  r(84, 30, 'Quadro', 'disjuntores, DR e DPS') + r(70, 158, 'Interruptor') + r(132, 206, 'Tomada com terra', '', 'end') + r(164, 66, 'Conduíte') +
  r(244, 194, 'Ralo sifonado') + r(330, 26, 'Ventilação do esgoto', '', 'end') + r(322, 236, 'Caixa de inspeção', '', 'end').replace('y="236"', 'y="234"').replace('x="322"', 'x="356"') +
  r(20, 272, 'Esgoto com caimento (1% a 2%)'),
);

// ------------------------------------------------------------------ impermeabilização
const IMPERMEABILIZACAO = svg(
  'Corte do piso do banheiro: laje, regularização com cantos arredondados, manta subindo na parede e mais alto no box, reforço no ralo, proteção, contrapiso e piso, com teste de lâmina de água',
  270,
  `${tijolos(10, 20, 26, 200)}${tijolos(324, 20, 26, 200)}
  <rect x="10" y="220" width="340" height="30" fill="${C.concreto}"/>
  <path d="M36 214 H324" stroke="#94a3b8" stroke-width="6"/>
  <path d="M38 180 V206 q0 8 8 8 H314 q8 0 8 -8 V60" stroke="${C.manta}" stroke-width="4" fill="none"/>
  <rect x="44" y="200" width="272" height="8" fill="#cbd5e1"/>
  <path d="M44 200 H316 V186 L180 196 L44 186 Z" fill="${C.argamassa}"/>
  <path d="M44 186 L180 196 L316 186" stroke="#e5e7eb" stroke-width="5" fill="none"/>
  <rect x="172" y="194" width="16" height="26" fill="#9ca3af"/><path d="M162 206 h36" stroke="${C.manta}" stroke-width="6"/>
  <path d="M60 172 H300" stroke="${C.agua}" stroke-width="2" stroke-dasharray="6 4"/>`,
  l(70, 120, 42, 180) + l(300, 52, 320, 62) + l(206, 152, 184, 204) + l(90, 152, 110, 190) + l(254, 252, 250, 208),
  r(74, 114, 'Manta sobe na parede', 'em geral uns 30 cm') + r(310, 40, 'No box, mais alto', '', 'end') + r(20, 240, 'Laje') +
  r(200, 146, 'Reforço no ralo') + r(110, 168, 'Teste: água parada ~72 h') + r(46, 146, 'Contrapiso e piso') + r(244, 240, 'Proteção da manta').replace('x="244"', 'x="210"'),
);

// ------------------------------------------------------------------ reboco
const REBOCO = svg(
  'Corte da parede: tijolo, chapisco, reboco com taliscas, tela no encontro com o pilar e régua de 2 metros conferindo a superfície',
  270,
  `<rect x="10" y="30" width="60" height="200" fill="${C.concreto}"/>
  ${tijolos(70, 30, 110, 200)}
  <rect x="180" y="30" width="6" height="200" fill="#9ca3af"/>
  <g fill="#6b7280">${Array.from({ length: 34 }, (_, i) => `<circle cx="${182 + (i % 2) * 2}" cy="${34 + i * 6}" r="1.4"/>`).join('')}</g>
  <rect x="186" y="30" width="22" height="200" fill="${C.argamassa}"/>
  <rect x="186" y="60" width="22" height="16" fill="#9ca3af"/><rect x="186" y="190" width="22" height="16" fill="#9ca3af"/>
  <path d="M50 130 H94" stroke="#0ea5e9" stroke-width="2" stroke-dasharray="3 2"/>
  <rect x="212" y="30" width="8" height="200" fill="${C.madeira}"/>`,
  l(40, 22, 40, 30) + l(125, 22, 125, 30) + l(232, 94, 184, 100) + l(232, 140, 198, 140) + l(232, 182, 198, 196) + l(72, 160, 72, 132) + l(232, 50, 220, 60),
  r(26, 18, 'Pilar') + r(108, 18, 'Tijolo') + r(236, 92, 'Chapisco', 'antes do reboco') + r(236, 140, 'Reboco') + r(236, 180, 'Talisca', 'guia da espessura') +
  r(20, 174, 'Tela no encontro', 'pilar e parede') + r(236, 50, 'Régua de 2 m', 'sem ondulações'),
);

// ------------------------------------------------------------------ contrapiso
const CONTRAPISO = svg(
  'Corte do contrapiso: laje, contrapiso nivelado na sala e com caimento para o ralo no banheiro, taliscas e soleira entre os cômodos',
  250,
  `<rect x="10" y="170" width="340" height="30" fill="${C.concreto}"/>
  <rect x="10" y="146" width="150" height="24" fill="${C.argamassa}"/>
  <path d="M170 146 L340 160 L340 170 L170 170 Z" fill="${C.argamassa}"/>
  <rect x="160" y="140" width="10" height="30" fill="${C.escuro}"/>
  <rect x="300" y="156" width="14" height="30" fill="#9ca3af"/>
  <g fill="#9ca3af"><rect x="40" y="140" width="10" height="6"/><rect x="110" y="140" width="10" height="6"/></g>
  <path d="M190 132 L290 140" stroke="${C.manta}" stroke-width="1.5" marker-end="url(#seta2)"/>
  <path d="M20 134 H150" stroke="#0ea5e9" stroke-width="1" stroke-dasharray="4 3"/>
  <defs><marker id="seta2" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill="${C.manta}"/></marker></defs>`,
  l(45, 110, 45, 140) + l(165, 100, 165, 140) + l(318, 210, 308, 186) + l(80, 214, 80, 200),
  r(12, 104, 'Taliscas', 'nível conferido') + r(168, 96, 'Soleira entre cômodos') + r(190, 124, 'Caimento para o ralo') + r(356, 222, 'Ralo', '', 'end') +
  r(60, 228, 'Laje') + r(14, 70, 'Sala: nivelado') + r(346, 70, 'Banheiro: caimento', 'teste com balde de água', 'end'),
);

// ------------------------------------------------------------------ pisos e revestimentos
const REVESTIMENTOS = svg(
  'Corte do piso: contrapiso, argamassa colante no chão e na peça (dupla colagem), placas com juntas iguais e espaçadores, rejunte e junta de movimentação na borda',
  264,
  `<rect x="10" y="160" width="340" height="40" fill="${C.argamassa}"/>
  <path d="M10 160 ${Array.from({ length: 34 }, () => 'l5 -6 l5 6').join(' ')}" fill="#9ca3af"/>
  <g fill="#e7e5e4" stroke="#a8a29e">${[0, 1, 2].map((i) => `<rect x="${34 + i * 104}" y="134" width="98" height="16"/>`).join('')}</g>
  <g fill="#a8a29e">${[0, 1, 2].map((i) => `<rect x="${34 + i * 104}" y="150" width="98" height="4"/>`).join('')}</g>
  <g fill="${C.escuro}"><rect x="132" y="134" width="6" height="20"/><rect x="236" y="134" width="6" height="20"/></g>
  <rect x="14" y="128" width="14" height="32" fill="#fde68a" stroke="#d97706"/>
  ${tijolos(0, 60, 14, 100)}`,
  l(30, 72, 22, 128) + l(84, 116, 84, 134) + l(150, 116, 136, 134) + l(250, 116, 239, 134) + l(200, 178, 190, 152) + l(330, 212, 300, 158) + l(40, 220, 40, 200),
  r(30, 66, 'Junta de movimentação na borda') + r(70, 110, 'Placa') + r(140, 110, 'Junta e rejunte') + r(240, 110, 'Espaçador') +
  r(206, 186, 'Argamassa também na peça') + r(350, 224, 'Argamassa no chão', 'desempenadeira dentada', 'end') + r(20, 232, 'Contrapiso'),
);

// ------------------------------------------------------------------ portas e janelas
const ESQUADRIAS = svg(
  'Corte da janela: verga em cima, janela vedada por fora, peitoril com caimento para fora e pingadeira que afasta a água da parede',
  280,
  `${tijolos(120, 20, 60, 60)}${tijolos(120, 180, 60, 80)}
  <rect x="116" y="74" width="68" height="12" fill="${C.concreto}"/>
  <rect x="140" y="86" width="20" height="80" fill="#e0f2fe" stroke="${C.escuro}" stroke-width="2"/>
  <path d="M116 176 L196 182 L196 188 L116 182 Z" fill="${C.concreto}"/>
  <path d="M180 188 h6" stroke="#fff" stroke-width="3"/>
  <g fill="#0f172a"><circle cx="160" cy="88" r="2.4"/><circle cx="160" cy="164" r="2.4"/></g>
  <path d="M220 120 Q206 160 194 180" stroke="${C.agua}" stroke-width="2" fill="none" stroke-dasharray="4 3"/>
  <path d="M196 188 Q198 210 202 230" stroke="${C.agua}" stroke-width="2" fill="none" stroke-dasharray="4 3"/>
  <text x="20" y="240" fill="#6b7280" font-size="10">dentro</text><text x="320" y="140" fill="#6b7280" font-size="10">fora</text>`,
  l(100, 72, 116, 80) + l(210, 92, 162, 90) + l(210, 170, 186, 180) + l(210, 210, 192, 189) + l(110, 122, 140, 124),
  r(96, 68, 'Verga', '', 'end') + r(214, 94, 'Vedação por fora', 'silicone, sem frestas') + r(214, 170, 'Peitoril com', 'caimento para fora') +
  r(214, 210, 'Pingadeira', 'afasta a água da parede') + r(106, 118, 'Janela no prumo', 'e no nível', 'end'),
);

// ------------------------------------------------------------------ louças e metais
const LOUCAS = svg(
  'Banheiro: vaso fixado com parafusos e anel de vedação na saída do esgoto, pia com sifão, registros na parede e ralo',
  280,
  `<rect x="10" y="20" width="340" height="200" fill="${C.argamassa}"/>
  <rect x="0" y="220" width="360" height="40" fill="${C.concreto}"/>
  <path d="M40 220 V170 h70 q10 0 10 14 q0 30 -30 36 Z" fill="#fff" stroke="${C.escuro}" stroke-width="2"/>
  <rect x="30" y="110" width="26" height="60" fill="#fff" stroke="${C.escuro}" stroke-width="2"/>
  <rect x="64" y="220" width="24" height="30" fill="#9ca3af"/><ellipse cx="76" cy="220" rx="16" ry="4" fill="#fbbf24" stroke="#b45309"/>
  <g fill="${C.escuro}"><rect x="46" y="214" width="4" height="10"/><rect x="104" y="214" width="4" height="10"/></g>
  <path d="M170 120 h90 v10 q-45 24 -90 0 Z" fill="#fff" stroke="${C.escuro}" stroke-width="2"/>
  <path d="M215 140 v24 q0 12 12 12 q12 0 12 -12 v-6 M239 158 h30 V220" stroke="#9ca3af" stroke-width="6" fill="none"/>
  <path d="M215 104 v16 M210 104 h10" stroke="${C.escuro}" stroke-width="3"/>
  <circle cx="300" cy="90" r="8" fill="#fff" stroke="#dc2626" stroke-width="3"/><circle cx="326" cy="90" r="8" fill="#fff" stroke="#2563eb" stroke-width="3"/>
  <rect x="300" y="214" width="22" height="8" fill="${C.escuro}"/>`,
  l(140, 238, 90, 222) + l(140, 196, 108, 216) + l(262, 146, 240, 160) + l(320, 60, 312, 82) + l(330, 238, 314, 222),
  r(142, 242, 'Anel de vedação', 'na saída do esgoto') + r(142, 196, 'Parafusos: vaso firme') + r(262, 144, 'Sifão sem vazar') +
  r(346, 54, 'Registros: quente e fria', '', 'end') + r(346, 252, 'Ralo', '', 'end'),
);

// ------------------------------------------------------------------ pintura
const PINTURA = svg(
  'Camadas da pintura sobre o reboco: selador, massa e duas a três demãos de tinta, e a lanterna de lado para ver defeitos',
  255,
  `<rect x="20" y="30" width="60" height="180" fill="${C.argamassa}"/>
  <rect x="80" y="30" width="16" height="180" fill="#e0e7ff"/>
  <rect x="96" y="30" width="16" height="180" fill="#f5f5f4"/>
  <rect x="112" y="30" width="10" height="180" fill="#99f6e4"/><rect x="122" y="30" width="10" height="180" fill="#5eead4"/>
  <rect x="250" y="150" width="40" height="18" rx="4" fill="${C.escuro}" transform="rotate(-20 270 159)"/>
  <path d="M248 150 L140 90 L140 200 Z" fill="#fde68a" opacity=".55"/>`,
  l(50, 22, 50, 30) + l(88, 222, 88, 210) + l(104, 222, 104, 210) + l(128, 22, 127, 30) + l(296, 190, 280, 168),
  r(20, 18, 'Reboco seco') + r(86, 234, 'Selador', '', 'end') + r(106, 234, 'Massa') + r(132, 18, 'Tinta: 2 a 3 demãos') +
  r(350, 204, 'Lanterna de lado', 'mostra manchas e ondas', 'end'),
);

// ------------------------------------------------------------------ entrega e habite-se
const ENTREGA = svg(
  'Fachada da casa com os pontos da vistoria de entrega: tomadas e interruptores, água e ralos, portas e janelas, e documentos como habite-se e averbação',
  292,
  `<path d="M60 110 L180 40 L300 110 Z" fill="${C.telha}"/>
  <rect x="80" y="110" width="200" height="110" fill="#f5f5f4" stroke="${C.borda}"/>
  <rect x="160" y="150" width="40" height="70" fill="#a16207"/>
  <rect x="100" y="140" width="40" height="34" fill="#e0f2fe" stroke="${C.escuro}"/><rect x="220" y="140" width="40" height="34" fill="#e0f2fe" stroke="${C.escuro}"/>
  <rect x="0" y="220" width="360" height="16" fill="#86efac"/>
  ${[[100, 196], [250, 196], [180, 136], [326, 54]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="10" fill="#0f766e"/><text class="sem-halo" x="${x}" y="${y! + 4}" fill="#fff" font-size="11" font-weight="700" text-anchor="middle">${i + 1}</text>`).join('')}
  <rect x="306" y="66" width="40" height="44" fill="#fff" stroke="${C.escuro}"/><path d="M312 78 h28 M312 88 h28 M312 98 h20" stroke="${C.borda}"/>`,
  '',
  r(10, 18, '1 Tomadas, interruptores e DR') + r(10, 32, '2 Torneiras, descargas e ralos') +
  r(10, 254, '3 Portas e janelas') + r(10, 268, '4 Documentos: habite-se e averbação'),
);

export const DESENHOS_FASES: Record<string, string> = {
  fundacao: FUNDACAO,
  alvenaria: ALVENARIA,
  telhado: TELHADO,
  instalacoes: INSTALACOES,
  impermeabilizacao: IMPERMEABILIZACAO,
  reboco: REBOCO,
  contrapiso: CONTRAPISO,
  revestimentos: REVESTIMENTOS,
  esquadrias: ESQUADRIAS,
  loucas: LOUCAS,
  pintura: PINTURA,
  entrega: ENTREGA,
};
