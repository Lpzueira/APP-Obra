/**
 * Desenho da casa com jardim (tela de entrada e ícone do app).
 * Só SVG próprio, sem imagens externas. O movimento vem das classes no estilo.css
 * (sol girando, nuvem passando, fumaça na chaminé, árvore balançando) e para sozinho
 * quando o iPhone está com "Reduzir movimento" ligado.
 */
export const CASA_SVG = `<svg class="casa-svg" viewBox="0 0 200 180" width="176" height="158" role="img" aria-label="Casa com jardim">
  <g transform="translate(8 0)"><g class="casa-raios" fill="#ffcf3f">
    <rect x="163" y="8" width="4" height="10" rx="2"/><rect x="163" y="58" width="4" height="10" rx="2"/>
    <rect x="135" y="36" width="10" height="4" rx="2"/><rect x="185" y="36" width="10" height="4" rx="2"/>
    <rect x="143" y="16" width="4" height="10" rx="2" transform="rotate(-45 145 21)"/><rect x="183" y="16" width="4" height="10" rx="2" transform="rotate(45 185 21)"/>
    <rect x="143" y="50" width="4" height="10" rx="2" transform="rotate(45 145 55)"/><rect x="183" y="50" width="4" height="10" rx="2" transform="rotate(-45 185 55)"/>
  </g><circle cx="165" cy="38" r="15" fill="#ffd54a"/></g>
  <g class="casa-nuvem" fill="#eef3f8"><ellipse cx="34" cy="34" rx="22" ry="11"/><ellipse cx="46" cy="27" rx="13" ry="11"/><ellipse cx="25" cy="29" rx="10" ry="9"/></g>
  <rect x="138" y="64" width="13" height="26" rx="2" fill="#9b5b3d"/>
  <g class="casa-fumaca" fill="#d9dde2"><circle cx="145" cy="58" r="6"/><circle cx="143" cy="58" r="7"/><circle cx="146" cy="58" r="5"/></g>
  <rect x="66" y="98" width="104" height="58" rx="4" fill="#fbe7c6"/>
  <path d="M58 102 L118 58 L178 102 Z" fill="#e0533f"/>
  <path d="M58 102 L118 58 L178 102" fill="none" stroke="#b93b2b" stroke-width="5" stroke-linejoin="round"/>
  <rect x="108" y="118" width="22" height="38" rx="3" fill="#8a4f2e"/><circle cx="125" cy="138" r="2" fill="#ffd54a"/>
  <rect x="78" y="112" width="20" height="18" rx="3" fill="#7cc4ee"/><rect x="142" y="112" width="20" height="18" rx="3" fill="#7cc4ee"/>
  <path d="M78 121 H98 M88 112 V130 M142 121 H162 M152 112 V130" stroke="#fff" stroke-width="2"/>
  <g class="casa-arvore"><rect x="42" y="118" width="8" height="38" rx="3" fill="#7a4a2a"/><circle cx="46" cy="110" r="22" fill="#5cb85c"/><circle cx="34" cy="118" r="13" fill="#4cae4c"/><circle cx="58" cy="117" r="13" fill="#4cae4c"/></g>
  <rect x="10" y="154" width="180" height="12" rx="6" fill="#6cc06c"/>
  <circle cx="70" cy="155" r="3.5" fill="#ff7aa8"/><circle cx="170" cy="155" r="3.5" fill="#ffd54a"/><circle cx="182" cy="156" r="3" fill="#ff7aa8"/>
</svg>`;
