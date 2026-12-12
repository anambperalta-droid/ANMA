// Monta las piezas del celu de la landing a partir de la foto de la mano.
//
// Antes esto generaba TRES fotos de la misma mano con distinta pantalla, y en
// la landing se veian las tres al lado: se leia como un error de armado. Ahora
// genera la mano una sola vez y las pantallas aparte, y la landing las apila
// por CSS, asi la mano no se mueve y lo unico que cambia es la pantalla.
//
// Si tocas S o CROP, hay que actualizar tambien los porcentajes de .celu-pant
// en index.html, que son estas mismas medidas en escala.
const sharp = require('C:/Users/anamb/Downloads/ANMA/anma-app/node_modules/sharp');
const BASE = process.argv[2] || 'C:/Users/anamb/Downloads/ANMA/anma-app/public/screens/mano-base.png';
const DIR  = 'C:/Users/anamb/Downloads/ANMA/anma-app/public/screens/';
// Recorte: el contenido de la foto va de x192 y de y231; dejamos 64px de aire.
const CROP = { left: 128, top: 167, width: 896, height: 1369 };
// Pantalla verde dentro del recorte
const S = { x: 300 - CROP.left, y: 246 - CROP.top, w: 396, h: 829, r: 20 };
const FINAL = 680;

const pantallas = [
  { src: 'mobile-analisis.png',  out: 'pant-analisis.webp'  },
  { src: 'mobile-pedido.png',    out: 'pant-pedido.webp'    },
  { src: 'mobile-logistica.png', out: 'pant-logistica.webp' },
];

(async () => {
  // 1. La mano sola. Donde iba la pantalla queda el violeta mas oscuro de la
  //    marca, para que no asome el verde del croma si una captura tarda.
  const tapa = Buffer.from(
    `<svg width="${S.w + 2}" height="${S.h + 2}"><rect width="${S.w + 2}" height="${S.h + 2}" rx="${S.r + 1}" ry="${S.r + 1}" fill="#2B0A60"/></svg>`);
  const recortada = await sharp(BASE).extract(CROP).png().toBuffer();
  const mano = await sharp(recortada)
    .composite([{ input: tapa, left: S.x - 1, top: S.y - 1 }])
    .png().toBuffer();
  let info = await sharp(mano).resize(FINAL).webp({ quality: 86 }).toFile(DIR + 'mano-sola.webp');
  console.log('mano-sola.webp', info.width + 'x' + info.height, Math.round(info.size / 1024) + ' KB');

  // 2. Las pantallas, al tamano exacto que ocupan dentro de la foto.
  const mascara = Buffer.from(
    `<svg width="${S.w}" height="${S.h}"><rect width="${S.w}" height="${S.h}" rx="${S.r}" ry="${S.r}" fill="#fff"/></svg>`);
  for (const p of pantallas) {
    info = await sharp(DIR + p.src)
      .resize(S.w, S.h, { fit: 'cover', position: 'top' })
      .composite([{ input: mascara, blend: 'dest-in' }])
      .webp({ quality: 86, alphaQuality: 100 }).toFile(DIR + p.out);
    console.log(p.out, info.width + 'x' + info.height, Math.round(info.size / 1024) + ' KB');
  }

  console.log('\nMedidas para .celu-pant en index.html:');
  console.log('  left ' + (S.x / CROP.width * 100).toFixed(3) + '%  top ' + (S.y / CROP.height * 100).toFixed(3) + '%');
  console.log('  width ' + (S.w / CROP.width * 100).toFixed(3) + '%  height ' + (S.h / CROP.height * 100).toFixed(3) + '%');
})();
