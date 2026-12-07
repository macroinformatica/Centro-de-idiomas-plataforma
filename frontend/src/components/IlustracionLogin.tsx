// Ilustración del login (dibujo propio en SVG): laptop con una clase en línea,
// birrete, globo de saludo, libros y nubes.
const AZUL = '#232057'

function Nube({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fff">
      <circle cx="0" cy="0" r="46" />
      <circle cx="58" cy="-22" r="62" />
      <circle cx="128" cy="4" r="42" />
      <rect x="-46" y="-6" width="216" height="52" rx="26" />
      <circle cx="-40" cy="20" r="26" />
      <circle cx="164" cy="20" r="26" />
    </g>
  )
}

function Brillo({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -14 C2 -4 4 -2 14 0 C4 2 2 4 0 14 C-2 4 -4 2 -14 0 C-4 -2 -2 -4 0 -14Z" fill="#fff" opacity="0.85" />
}

export default function IlustracionLogin() {
  return (
    <svg viewBox="0 0 600 760" preserveAspectRatio="xMidYMid slice" className="h-full w-full" role="img" aria-label="Ilustración de una clase en línea">
      <defs>
        <linearGradient id="pantalla" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f59be6" />
          <stop offset="1" stopColor="#a98af7" />
        </linearGradient>
      </defs>

      {/* Nubes */}
      <Nube x={-40} y={120} s={1.1} />
      <Nube x={470} y={70} s={0.9} />
      <Nube x={-20} y={690} s={1} />
      <Nube x={440} y={650} s={1.15} />

      <Brillo x={330} y={90} s={1.2} />
      <Brillo x={90} y={420} />
      <Brillo x={540} y={330} s={0.8} />
      <Brillo x={250} y={600} s={0.7} />

      {/* Birrete */}
      <g transform="rotate(-12 170 190)">
        <polygon points="96,196 170,168 244,196 170,224" fill={AZUL} transform="translate(8 8)" opacity="0.35" />
        <path d="M126 204 L126 246 Q170 270 214 246 L214 204 Z" fill={AZUL} />
        <polygon points="96,196 170,168 244,196 170,224" fill="#3b3787" />
        <polygon points="96,196 170,168 244,196 170,224" fill="none" stroke={AZUL} strokeWidth="5" strokeLinejoin="round" />
        <circle cx="170" cy="196" r="7" fill="#ffc83d" />
        <path d="M170 196 Q222 204 232 236" stroke="#ffc83d" strokeWidth="5" fill="none" strokeLinecap="round" />
        <rect x="224" y="234" width="16" height="26" rx="6" fill="#ffc83d" />
      </g>

      {/* Globo de saludo */}
      <g>
        <rect x="372" y="150" width="168" height="92" rx="34" fill={AZUL} transform="translate(9 9)" />
        <path d="M402 236 L382 276 L440 240 Z" fill={AZUL} transform="translate(9 9)" />
        <rect x="372" y="150" width="168" height="92" rx="34" fill="#fff" />
        <path d="M402 236 L382 276 L440 240 Z" fill="#fff" />
        <text x="456" y="208" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="34" fill="#6d3be0">¡Hola!</text>
      </g>

      {/* Laptop con una clase */}
      <g transform="rotate(-6 300 400)">
        <rect x="118" y="290" width="364" height="236" rx="22" fill={AZUL} transform="translate(12 12)" opacity="0.45" />
        <rect x="118" y="290" width="364" height="236" rx="22" fill={AZUL} />
        <rect x="134" y="306" width="332" height="204" rx="12" fill="url(#pantalla)" />
        <rect x="156" y="326" width="128" height="12" rx="6" fill="#fff" opacity="0.9" />
        <rect x="156" y="346" width="80" height="9" rx="4.5" fill="#fff" opacity="0.6" />
        <circle cx="300" cy="420" r="40" fill="#fff" />
        <polygon points="288,398 288,442 322,420" fill="#6d3be0" />
        <rect x="156" y="478" width="288" height="9" rx="4.5" fill="#fff" opacity="0.4" />
        <rect x="156" y="478" width="196" height="9" rx="4.5" fill="#ffc83d" />
        <path d="M84 526 L516 526 L548 560 Q548 568 540 568 L60 568 Q52 568 52 560 Z" fill="#ece8ff" />
        <path d="M52 560 L548 560 Q548 568 540 568 L60 568 Q52 568 52 560 Z" fill="#c9c1f5" />
        <rect x="262" y="530" width="76" height="10" rx="5" fill="#c9c1f5" />
      </g>

      {/* Libros */}
      <g>
        <rect x="402" y="560" width="150" height="30" rx="7" fill={AZUL} transform="translate(8 8)" />
        <rect x="402" y="560" width="150" height="30" rx="7" fill="#ffc83d" />
        <rect x="414" y="530" width="130" height="30" rx="7" fill="#fff" />
        <rect x="420" y="500" width="118" height="30" rx="7" fill={AZUL} />
        <rect x="402" y="560" width="14" height="30" fill="#e5a91f" />
        <rect x="414" y="530" width="12" height="30" fill="#ddd8ff" />
        <rect x="420" y="500" width="12" height="30" fill="#3b3787" />
      </g>

      {/* Lápiz */}
      <g transform="rotate(38 110 560)">
        <rect x="60" y="548" width="120" height="24" rx="4" fill="#ffc83d" />
        <rect x="60" y="548" width="20" height="24" rx="4" fill="#f59be6" />
        <polygon points="180,548 206,560 180,572" fill="#ffe2a8" />
        <polygon points="198,556 206,560 198,564" fill={AZUL} />
        <rect x="80" y="548" width="6" height="24" fill="#e5a91f" />
      </g>
    </svg>
  )
}
