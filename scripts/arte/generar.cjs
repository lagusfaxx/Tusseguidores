#!/usr/bin/env node
/**
 * Genera las imágenes fijas de la tienda: el ícono en todos los tamaños (desde
 * public/icon.svg) y la ilustración de la portada (desde hero.html). Solo hace
 * falta correrlo si cambias el dibujo; los archivos ya están en public/.
 * Necesita Playwright, que no es dependencia de la tienda.
 */
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const raiz = path.join(__dirname, "..", "..");
const publico = (f) => path.join(raiz, "public", f);

/** favicon.ico con los PNG adentro: lo leen todos los navegadores y Google. */
function ico(imagenes) {
  const cabecera = Buffer.alloc(6 + 16 * imagenes.length);
  cabecera.writeUInt16LE(1, 2);
  cabecera.writeUInt16LE(imagenes.length, 4);
  let desde = cabecera.length;
  imagenes.forEach(({ lado, png }, i) => {
    const o = 6 + 16 * i;
    cabecera.writeUInt8(lado, o);
    cabecera.writeUInt8(lado, o + 1);
    cabecera.writeUInt16LE(1, o + 4);
    cabecera.writeUInt16LE(32, o + 6);
    cabecera.writeUInt32LE(png.length, o + 8);
    cabecera.writeUInt32LE(desde, o + 12);
    desde += png.length;
  });
  return Buffer.concat([cabecera, ...imagenes.map((i) => i.png)]);
}

(async () => {
  const navegador = await chromium.launch();
  const svg = fs.readFileSync(publico("icon.svg"), "utf8");
  const pagina = await navegador.newPage();
  const icono = async (lado, fondo) => {
    await pagina.setViewportSize({ width: lado, height: lado });
    await pagina.setContent(
      `<body style="margin:0;background:${fondo ?? "transparent"}">${svg.replace("<svg ", `<svg style="display:block" width="${lado}" height="${lado}" `)}</body>`,
    );
    return pagina.screenshot({ omitBackground: true });
  };

  fs.writeFileSync(
    publico("favicon.ico"),
    ico(await [16, 32, 48].reduce(async (a, lado) => [...(await a), { lado, png: await icono(lado) }], [])),
  );
  for (const lado of [96, 192, 512]) fs.writeFileSync(publico(`icon-${lado}.png`), await icono(lado));
  // iOS pinta de negro lo transparente: el de Apple va a sangre.
  fs.writeFileSync(publico("apple-touch-icon.png"), await icono(180, "#c4ff45"));

  const hero = await navegador.newPage({ viewport: { width: 620, height: 600 }, deviceScaleFactor: 2 });
  await hero.goto(`file://${path.join(__dirname, "hero.html")}`);
  const iconos = fs.readFileSync(path.join(raiz, "src/components/icons.tsx"), "utf8");
  const trazo = (red) => iconos.match(new RegExp(`\\b${red}:\\s*"([^"]+)"`))[1];
  await hero.evaluate(
    (redes) => {
      for (const [id, d] of redes) {
        const el = document.getElementById(id);
        const l = el.clientWidth * 0.54;
        el.innerHTML = `<svg width="${l}" height="${l}" viewBox="0 0 24 24" fill="#fff"><path d="${d}"/></svg>`;
      }
      const tonos = [["#ffb36b", "#f0296b"], ["#55cdf7", "#4b4fe0"], ["#c4ff45", "#1fbf5b"], ["#b98aff", "#7c3aed"], ["#ffd76b", "#ff7a3d"], ["#ff8ac0", "#a82bc4"]];
      document.getElementById("gr").innerHTML = tonos.map(([a, b]) => `<i style="background:linear-gradient(140deg,${a},${b})"></i>`).join("");
    },
    [["ig", "instagram"], ["tt", "tiktok"], ["yt", "youtube"], ["sp", "spotify"], ["tg", "telegram"]].map(([id, red]) => [id, trazo(red)]),
  );
  await hero.evaluate(() => document.fonts.ready);
  const png = await hero.screenshot({ omitBackground: true });
  // A WebP con el propio navegador: conserva la transparencia y pesa la décima parte.
  const webp = await hero.evaluate(async (datos) => {
    const img = new Image();
    img.src = `data:image/png;base64,${datos}`;
    await img.decode();
    const lienzo = document.createElement("canvas");
    lienzo.width = img.width;
    lienzo.height = img.height;
    lienzo.getContext("2d").drawImage(img, 0, 0);
    return lienzo.toDataURL("image/webp", 0.82).split(",")[1];
  }, png.toString("base64"));
  fs.writeFileSync(publico("img/hero.webp"), Buffer.from(webp, "base64"));
  await navegador.close();
})();
