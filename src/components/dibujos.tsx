/** Ilustraciones de los cuatro pasos de "Cómo se compra". Solo adorno. */

const FONDOS = [
  ["#7c3aed", "#3b1a80"],
  ["#f0296b", "#7a1258"],
  ["#1fae6a", "#0b4f46"],
  ["#2a8cf0", "#20308f"],
];

const blanco = { fill: "#fff" };
const suave = { fill: "#fff", fillOpacity: 0.28 };
const tinta = { fill: "#12101c" };
const linea = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const ESCENAS = [
  // Tres packs, con el del medio elegido.
  <g key="0">
    <rect x="52" y="52" width="58" height="66" rx="13" {...suave} />
    <rect x="190" y="52" width="58" height="66" rx="13" {...suave} />
    <rect x="112" y="34" width="76" height="92" rx="17" {...blanco} />
    <rect x="128" y="92" width="44" height="9" rx="4.5" fill="#d8d3ee" />
    <rect x="128" y="107" width="28" height="7" rx="3.5" fill="#e9e6f6" />
    <circle cx="150" cy="66" r="17" fill="#c4ff45" />
    <path d="m142 66.5 6 6 10-11.5" stroke="#12101c" strokeWidth="4" {...linea} />
  </g>,
  // Campo con la arroba y el cursor.
  <g key="1">
    <rect x="46" y="52" width="208" height="54" rx="17" {...blanco} />
    <circle cx="76" cy="79" r="16" fill="#ffd9e6" />
    <path d="M82 79a6 6 0 1 1-6-6 6 6 0 0 1 6 6v1.5a3.5 3.5 0 0 0 6 2.3" stroke="#d11f5f" strokeWidth="3" {...linea} />
    <rect x="102" y="74" width="86" height="10" rx="5" {...tinta} />
    <rect x="196" y="66" width="3.5" height="26" rx="1.7" fill="#f0296b" />
    <path d="m216 90 7.5 29 6.5-10.5 12-2.5Z" {...tinta} stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" />
  </g>,
  // Tarjeta con el candado.
  <g key="2">
    <rect x="84" y="36" width="142" height="88" rx="15" {...suave} transform="rotate(9 155 80)" />
    <rect x="74" y="38" width="142" height="88" rx="15" {...blanco} transform="rotate(-5 145 82)" />
    <g transform="rotate(-5 145 82)">
      <rect x="74" y="56" width="142" height="15" {...tinta} />
      <rect x="88" y="86" width="27" height="20" rx="5" fill="#ffd76b" />
      <rect x="124" y="92" width="46" height="8" rx="4" fill="#d8d3ee" />
    </g>
    <circle cx="214" cy="112" r="21" fill="#c4ff45" />
    <rect x="204" y="109" width="20" height="14" rx="4" {...tinta} />
    <path d="M208.5 109v-4.5a5.5 5.5 0 0 1 11 0v4.5" stroke="#12101c" strokeWidth="3.5" {...linea} />
  </g>,
  // Barra de avance con la curva que sube.
  <g key="3">
    <rect x="62" y="34" width="176" height="94" rx="18" {...blanco} />
    <path d="M80 92c20 0 24-14 42-15s24 6 40-6 20-20 36-22" stroke="#2a6ff0" strokeWidth="6" {...linea} />
    <circle cx="200" cy="49" r="7" fill="#c4ff45" stroke="#12101c" strokeWidth="3.5" />
    <rect x="80" y="107" width="140" height="8" rx="4" fill="#e3e0f2" />
    <rect x="80" y="107" width="98" height="8" rx="4" {...tinta} />
  </g>,
];

export function DibujoPaso({ paso }: { paso: number }) {
  const [a, b] = FONDOS[paso];
  return (
    <svg viewBox="0 0 300 160" className="block w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`paso-${paso}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="300" height="160" fill={`url(#paso-${paso})`} />
      <circle cx="150" cy="80" r="92" fill="#fff" fillOpacity="0.07" />
      {ESCENAS[paso]}
    </svg>
  );
}
