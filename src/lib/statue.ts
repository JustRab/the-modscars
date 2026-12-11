// "El Modscar": estatuilla original. Un moderador dorado con audífonos
// y martillo de baneo en alto, sobre pedestal facetado.
let n = 0;
export function statueSVG(cls = 'statue'): string {
  const id = `st${n++}`;
  const L = `url(#${id}l)`, M = `url(#${id}m)`, D = `url(#${id}d)`;
  return `
<svg class="${cls}" viewBox="0 0 220 430" xmlns="http://www.w3.org/2000/svg" aria-label="Trofeo Modscar">
  <defs>
    <linearGradient id="${id}l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d2"/><stop offset=".45" stop-color="#ffd447"/><stop offset="1" stop-color="#d99a12"/></linearGradient>
    <linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd447"/><stop offset="1" stop-color="#a86d06"/></linearGradient>
    <linearGradient id="${id}d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a86d06"/><stop offset="1" stop-color="#4a2a00"/></linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="${id}c"><use href="#${id}body"/></clipPath>
  </defs>
  <g id="${id}body">
    <!-- martillo de baneo -->
    <polygon points="150,150 156,151 176,44 170,43" fill="${D}"/>
    <polygon points="146,22 196,32 190,64 140,54" fill="${M}"/>
    <polygon points="146,22 196,32 194,42 144,32" fill="${L}"/>
    <polygon points="140,54 190,64 191,58 141,48" fill="${D}"/>
    <!-- brazo en alto -->
    <polygon points="132,108 146,104 176,72 164,64" fill="${L}"/>
    <polygon points="146,104 150,114 180,80 176,72" fill="${D}"/>
    <circle cx="170" cy="70" r="10" fill="${M}"/>
    <!-- brazo abajo -->
    <polygon points="66,108 54,120 58,196 68,194 72,126" fill="${M}"/>
    <polygon points="54,120 50,190 58,196" fill="${D}"/>
    <!-- torso -->
    <polygon points="66,106 110,106 110,206 74,206" fill="${L}"/>
    <polygon points="110,106 146,106 136,206 110,206" fill="${D}"/>
    <polygon points="84,130 110,122 110,150 88,156" fill="${M}" opacity=".7"/>
    <!-- cinturón -->
    <polygon points="72,196 138,196 136,212 74,212" fill="${D}"/>
    <rect x="100" y="198" width="20" height="12" fill="${L}"/>
    <!-- piernas -->
    <polygon points="76,212 106,212 102,328 82,328" fill="${M}"/>
    <polygon points="110,212 136,212 130,328 112,328" fill="${D}"/>
    <polygon points="78,326 104,326 106,338 72,338" fill="${L}"/>
    <polygon points="110,326 132,326 140,338 108,338" fill="${M}"/>
    <!-- cuello y cabeza -->
    <polygon points="98,90 116,90 116,108 98,108" fill="${D}"/>
    <circle cx="107" cy="68" r="27" fill="${L}"/>
    <path d="M107 41 a27 27 0 0 1 0 54 z" fill="${M}"/>
    <!-- visor -->
    <path d="M86 64 Q107 56 128 64 L126 76 Q107 70 88 76 Z" fill="${D}"/>
    <!-- audífonos -->
    <path d="M78 66 Q78 30 107 30 Q136 30 136 66" fill="none" stroke="${D}" stroke-width="7" stroke-linecap="round"/>
    <rect x="70" y="56" width="14" height="26" rx="6" fill="${M}"/>
    <rect x="130" y="56" width="14" height="26" rx="6" fill="${D}"/>
    <path d="M77 80 Q80 98 100 96" fill="none" stroke="${M}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="101" cy="96" r="4" fill="${L}"/>
    <!-- pedestal -->
    <polygon points="56,338 164,338 172,352 48,352" fill="${L}"/>
    <polygon points="48,352 172,352 172,410 48,410" fill="${M}"/>
    <polygon points="110,352 172,352 172,410 110,410" fill="${D}"/>
    <polygon points="40,410 180,410 186,426 34,426" fill="${D}"/>
  </g>
  <rect x="66" y="364" width="88" height="34" rx="3" fill="#120a00" opacity=".85"/>
  <text x="110" y="387" text-anchor="middle" font-family="Unbounded, sans-serif" font-weight="800" font-size="12" fill="#ffd447" letter-spacing="1">MODSCAR</text>
  <g clip-path="url(#${id}c)"><rect class="gloss" x="-120" y="0" width="70" height="430" fill="url(#${id}g)" transform="skewX(-18)"/></g>
</svg>`;
}
