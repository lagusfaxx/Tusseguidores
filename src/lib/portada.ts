import { PLATFORM_PATHS } from "@/components/icons";
import { platformColor, platformLabel, serviceTypeLabel } from "./labels";

/**
 * Portadas de producto, dibujadas al vuelo como SVG.
 *
 * Salen en /img/productos/<red>-<tipo>.svg, las mismas direcciones que antes
 * eran archivos sueltos. Dibujarlas aquí significa que cualquier combinación
 * que publique el mantenimiento tiene portada: con archivos, las redes nuevas
 * quedaban con la imagen rota hasta que alguien corriera un script.
 *
 * Lo importante va en el cuadrado central de 262 px: la misma imagen se recorta
 * cuadrada en el teléfono y apaisada en el escritorio.
 */

/** Íconos de cada tipo de servicio, en una grilla de 24. */
const GLIFO: Record<string, string> = {
  seguidores:
    "M9.5 11.6a4.3 4.3 0 1 0 0-8.6 4.3 4.3 0 0 0 0 8.6Zm0 1.9c-4.4 0-8 2.3-8 5.6 0 1 .8 1.9 1.9 1.9h12.2c1.1 0 1.9-.9 1.9-1.9 0-3.3-3.6-5.6-8-5.6ZM19 5.8a1.2 1.2 0 0 1 1.2 1.2v1.5h1.5a1.2 1.2 0 0 1 0 2.4h-1.5v1.5a1.2 1.2 0 0 1-2.4 0v-1.5h-1.5a1.2 1.2 0 0 1 0-2.4h1.5V7A1.2 1.2 0 0 1 19 5.8Z",
  suscriptores:
    "M12 2a1.6 1.6 0 0 0-1.6 1.6v.5A6.3 6.3 0 0 0 5.7 10.2v3.3l-1.7 2.9c-.5.9.1 2.1 1.2 2.1h13.6c1.1 0 1.7-1.2 1.2-2.1l-1.7-2.9v-3.3a6.3 6.3 0 0 0-4.7-6.1v-.5A1.6 1.6 0 0 0 12 2ZM9.2 20a2.9 2.9 0 0 0 5.6 0Z",
  miembros:
    "M12 10.5a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6Zm-6.8 1.2a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4Zm13.6 0a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4ZM12 12.3c-3.6 0-6.3 2-6.3 5v1.5c0 .9.7 1.6 1.6 1.6h9.4c.9 0 1.6-.7 1.6-1.6v-1.5c0-3-2.7-5-6.3-5Zm-7.3.9C2.3 13.5.7 15 .7 17v.8c0 .7.5 1.2 1.2 1.2h2v-1.7c0-1.6.5-3 1.5-4.1Zm14.6 0c1 1.1 1.5 2.5 1.5 4.1V19h1.3c.7 0 1.2-.5 1.2-1.2V17c0-2-1.6-3.5-4-3.8Z",
  likes:
    "M12 20.8c-.4 0-.7-.1-1-.3C6.3 17.4 2 13.6 2 9.1 2 6 4.3 3.7 7.2 3.7c1.9 0 3.6.9 4.8 2.5 1.2-1.6 2.9-2.5 4.8-2.5C19.7 3.7 22 6 22 9.1c0 4.5-4.3 8.3-9 11.4-.3.2-.6.3-1 .3Z",
  reacciones:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM8.5 7.7a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2Zm7 0a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2ZM12 18.2c-2.8 0-5-1.8-5.6-4.1-.1-.5.2-.9.7-.9h9.8c.5 0 .8.4.7.9-.6 2.3-2.8 4.1-5.6 4.1Z",
  vistas:
    "M12 4.5C6.7 4.5 2.7 8 1 11.3a1.5 1.5 0 0 0 0 1.4C2.7 16 6.7 19.5 12 19.5s9.3-3.5 11-6.8a1.5 1.5 0 0 0 0-1.4C21.3 8 17.3 4.5 12 4.5Zm0 12a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9Zm0-2.3a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z",
  reproducciones:
    "M6 4.6c0-1.5 1.6-2.4 2.9-1.7l12 7.4c1.3.8 1.3 2.6 0 3.4l-12 7.4c-1.3.7-2.9-.2-2.9-1.7Z",
  comentarios:
    "M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6.5l-5 3.8c-.6.5-1.5 0-1.5-.8v-3H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm2.7 6.1a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm4.3 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm4.3 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Z",
  compartidos:
    "M13.3 3.8c0-1.2 1.4-1.8 2.3-1l7 6.6c.6.6.6 1.5 0 2.1l-7 6.6c-.9.8-2.3.2-2.3-1v-3.3c-5 0-8.2 1.5-10.4 4.9-.5.8-1.7.4-1.6-.6C2 11.6 6.3 7.9 13.3 7.2Z",
  guardados:
    "M6.5 2.5h11A2.5 2.5 0 0 1 20 5v15.3c0 1.1-1.2 1.7-2.1 1.1L12 17.3l-5.9 4.1c-.9.6-2.1 0-2.1-1.1V5a2.5 2.5 0 0 1 2.5-2.5Z",
  historias:
    "M12 1.8A10.2 10.2 0 1 0 22.2 12 10.2 10.2 0 0 0 12 1.8Zm0 2.6A7.6 7.6 0 1 1 4.4 12 7.6 7.6 0 0 1 12 4.4Zm0 2.2A5.4 5.4 0 1 0 17.4 12 5.4 5.4 0 0 0 12 6.6Z",
  "en-vivo":
    "M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4ZM7.7 6.1a1.3 1.3 0 0 0-1.9 0 8.4 8.4 0 0 0 0 11.8 1.3 1.3 0 0 0 1.9-1.8 5.8 5.8 0 0 1 0-8.2 1.3 1.3 0 0 0 0-1.8Zm8.6 0a1.3 1.3 0 0 1 1.9 0 8.4 8.4 0 0 1 0 11.8 1.3 1.3 0 0 1-1.9-1.8 5.8 5.8 0 0 0 0-8.2 1.3 1.3 0 0 1 0-1.8Z",
  trafico:
    "M4.5 13h2A1.5 1.5 0 0 1 8 14.5v5A1.5 1.5 0 0 1 6.5 21h-2A1.5 1.5 0 0 1 3 19.5v-5A1.5 1.5 0 0 1 4.5 13ZM11 8h2a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 13 21h-2a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 11 8Zm6.5-5h2A1.5 1.5 0 0 1 21 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-2a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 17.5 3Z",
  votos:
    "M5.5 2.5h13a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3v-13a3 3 0 0 1 3-3Zm11.8 5.8a1.5 1.5 0 0 0-2.1 0l-4.7 4.7-1.7-1.7a1.5 1.5 0 1 0-2.1 2.1l2.7 2.8a1.5 1.5 0 0 0 2.2 0l5.7-5.8a1.5 1.5 0 0 0 0-2.1Z",
  resenas:
    "M10.6 2.8c.6-1.2 2.2-1.2 2.8 0l2.3 4.8 5.2.7c1.3.2 1.8 1.8.9 2.7l-3.8 3.7.9 5.2c.2 1.3-1.1 2.3-2.3 1.7L12 19.1l-4.6 2.5c-1.2.6-2.5-.4-2.3-1.7l.9-5.2L2.2 11c-.9-.9-.4-2.5.9-2.7l5.2-.7Z",
  menciones:
    "M12 1.8a10.2 10.2 0 1 0 5.5 18.8 1.4 1.4 0 1 0-1.5-2.3A7.5 7.5 0 1 1 19.5 12v1.1a1.4 1.4 0 0 1-2.8 0V8.5a1.3 1.3 0 0 0-2.4-.7 4.7 4.7 0 1 0 .4 7.6 4 4 0 0 0 7.5-2.3V12A10.2 10.2 0 0 0 12 1.8Zm0 8.1a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2Z",
  premium:
    "M3.7 6.2 7.3 9l3.5-5.3a1.45 1.45 0 0 1 2.4 0L16.7 9l3.6-2.8c1-.8 2.5.1 2.2 1.4l-1.8 8.6c-.1.7-.7 1.1-1.4 1.1H4.7c-.7 0-1.3-.4-1.4-1.1L1.5 7.6c-.3-1.3 1.2-2.2 2.2-1.4ZM5 19h14a1.2 1.2 0 0 1 0 2.4H5A1.2 1.2 0 0 1 5 19Z",
  otros:
    "M10.7 2.9c.5-1.3 2.1-1.3 2.6 0l1.7 4.6c.2.7.7 1.2 1.4 1.4l4.6 1.7c1.3.5 1.3 2.3 0 2.8l-4.6 1.7c-.7.2-1.2.7-1.4 1.4l-1.7 4.6c-.5 1.3-2.1 1.3-2.6 0L9 16.5c-.2-.7-.7-1.2-1.4-1.4L3 13.4c-1.3-.5-1.3-2.3 0-2.8l4.6-1.7C8.3 8.7 8.8 8.2 9 7.5Z",
};

/** Lo que flota alrededor: a cada servicio le acompañan íconos de lo suyo. */
const ACOMPANA: Record<string, [string, string]> = {
  seguidores: ["likes", "miembros"],
  suscriptores: ["reproducciones", "likes"],
  miembros: ["comentarios", "seguidores"],
  likes: ["likes", "comentarios"],
  reacciones: ["likes", "resenas"],
  vistas: ["reproducciones", "trafico"],
  reproducciones: ["reproducciones", "trafico"],
  comentarios: ["comentarios", "likes"],
  compartidos: ["compartidos", "trafico"],
  guardados: ["guardados", "likes"],
  historias: ["vistas", "likes"],
  "en-vivo": ["vistas", "comentarios"],
  trafico: ["vistas", "compartidos"],
  votos: ["votos", "trafico"],
  resenas: ["resenas", "comentarios"],
  menciones: ["comentarios", "seguidores"],
  premium: ["resenas", "premium"],
  otros: ["otros", "likes"],
};

/** Degradados de las redes que tienen más de un color propio. */
const FONDO: Record<string, string[]> = {
  instagram: ["#ff9a3d", "#f0296b", "#a82bc4", "#4b4fe0"],
  tiktok: ["#0fd6d0", "#14202e", "#1b1426", "#fe2c55"],
  youtube: ["#ff5a4d", "#f00020", "#8d0015"],
  facebook: ["#4aa3ff", "#1877f2", "#0a3fa8"],
  telegram: ["#55cdf7", "#229ed9", "#0d5f9c"],
  whatsapp: ["#6df0a0", "#1fbf5b", "#08704a"],
  twitter: ["#565c70", "#262a38", "#0c0e15"],
  threads: ["#5d5a66", "#2a2830", "#0d0c10"],
  spotify: ["#4bea86", "#1db954", "#0a5a33"],
  twitch: ["#b98aff", "#9146ff", "#4a14a8"],
  kick: ["#8dff5c", "#35c40c", "#0d5b12"],
  linkedin: ["#4aa0ee", "#0a66c2", "#06376f"],
  discord: ["#8f9bff", "#5865f2", "#2a2f9e"],
  snapchat: ["#fff56b", "#ffd900", "#f2a100"],
  soundcloud: ["#ffb04d", "#ff5500", "#b32c00"],
  pinterest: ["#f5475f", "#c8102e", "#6d0518"],
};

const mezclar = (hex: string, con: number, parte: number) =>
  "#" +
  [1, 3, 5]
    .map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - parte) + con * parte))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");

function tonos(red: string): string[] {
  const color = platformColor(red);
  return FONDO[red] ?? [mezclar(color, 255, 0.3), color, mezclar(color, 10, 0.55)];
}

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** El logo de la red o, si no lo tenemos dibujado, su inicial. */
function logoDeRed(red: string, tinta: string): string {
  const d = red === "otros" ? undefined : PLATFORM_PATHS[red];
  if (d) return `<path d="${d}" fill="${tinta}"/>`;
  return `<text x="12" y="19.5" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif" font-weight="800" font-size="21" fill="${tinta}">${escapar(platformLabel(red).charAt(0))}</text>`;
}

/** Pastilla translúcida con un ícono: las piezas que flotan. */
function pieza(tipo: string, x: number, y: number, lado: number, giro: number, opacidad: number): string {
  const escala = (lado * 0.54) / 24;
  return (
    `<g transform="translate(${x} ${y}) rotate(${giro})" opacity="${opacidad}">` +
    `<rect x="${-lado / 2}" y="${-lado / 2}" width="${lado}" height="${lado}" rx="${lado * 0.3}" fill="#fff" fill-opacity=".2" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/>` +
    `<path transform="translate(${-12 * escala} ${-12 * escala}) scale(${escala})" d="${GLIFO[tipo] ?? GLIFO.otros}" fill="#fff" fill-rule="evenodd"/></g>`
  );
}

export type NivelDePortada = "economico" | "estandar" | "premium" | "";

/**
 * La escena completa. El nivel cambia la luz y suma piezas, para que tres
 * fichas del mismo servicio puestas en fila no parezcan la misma repetida.
 */
export function dibujarPortada(red: string, tipo: string, nivel: NivelDePortada = ""): string {
  const fondo = tonos(red);
  const medio = platformColor(red);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(medio.slice(i, i + 2), 16));
  const luz = 0.299 * r + 0.587 * g + 0.114 * b;
  // El glifo va del color de la red sobre la ficha blanca: los muy claros
  // (Snapchat, Kick) se oscurecen y los negros se dejan casi negros.
  const ficha = luz < 60 || red === "tiktok" ? "#15151d" : medio;
  const tinta = ficha === "#15151d" ? ficha : luz > 150 ? mezclar(medio, 0, 0.45) : medio;
  const [uno, dos] = ACOMPANA[tipo] ?? ACOMPANA.otros;
  const premium = nivel === "premium";
  const simple = nivel === "economico";
  const giro = premium ? 7 : simple ? 0 : -7;

  const paradas = fondo
    .map((c, i) => `<stop offset="${(i / (fondo.length - 1)).toFixed(2)}" stop-color="${c}"/>`)
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400" role="img" aria-label="${escapar(`${serviceTypeLabel(tipo)} para ${platformLabel(red)}`)}">
<defs>
<linearGradient id="f" x1="0" y1="0" x2="1" y2="1">${paradas}</linearGradient>
<radialGradient id="l" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity="${premium ? 0.6 : 0.38}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e3e1f1"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mezclar(tinta, 255, 0.22)}"/><stop offset="1" stop-color="${tinta}"/></linearGradient>
<filter id="s" x="-40%" y="-40%" width="180%" height="200%"><feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#08060f" flood-opacity=".42"/></filter>
</defs>
<rect width="600" height="400" fill="url(#f)"/>
<ellipse cx="300" cy="185" rx="${premium ? 330 : 270}" ry="${premium ? 250 : 205}" fill="url(#l)"/>
<g fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.5"><circle cx="300" cy="200" r="150"/><circle cx="300" cy="200" r="225"/>${premium ? '<circle cx="300" cy="200" r="300"/>' : ""}</g>
${pieza(uno, 118, 148, 74, -14, 0.95)}
${simple ? "" : pieza(dos, 486, 240, 84, 12, 0.95)}
${premium ? pieza("premium", 478, 112, 50, 14, 0.85) + pieza(uno, 104, 288, 50, 10, 0.75) : ""}
<g transform="translate(300 196) rotate(${giro})" filter="url(#s)">
<rect x="-81" y="-74" width="162" height="162" rx="44" fill="#bab6d3"/>
<rect x="-81" y="-81" width="162" height="162" rx="44" fill="url(#t)"/>
<path transform="translate(-52.8 -52.8) scale(4.4)" d="${GLIFO[tipo] ?? GLIFO.otros}" fill="url(#g)" fill-rule="evenodd"/>
</g>
<g transform="translate(378 274)"><circle r="33" fill="#fff"/><circle r="28.5" fill="${ficha}"/><g transform="translate(-15.6 -15.6) scale(1.3)">${logoDeRed(red, luz > 190 && ficha === medio ? "#15151d" : "#fff")}</g></g>
</svg>`;
}
