#!/usr/bin/env node
// Datos estructurados de /primeros, generados DESDE EL TEXTO VISIBLE.
//
// Google exige que el schema diga exactamente lo que ve la persona, y acá
// vale ademas la regla de la casa: lo que la interfaz afirma tiene que poder
// comprobarse. Por eso no se escribe a mano: se deriva del HTML.
//
//   node scripts/gen-schema-primeros.mjs           → reescribe el bloque
//   node scripts/gen-schema-primeros.mjs --check   → falla si quedo desfasado

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ARCHIVO = path.join(ROOT, 'public', 'primeros.html')
const DESDE = '<!-- schema:primeros -->'
const HASTA = '<!-- /schema:primeros -->'
const URL_BASE = 'https://anmahub.com/primeros'

const limpiar = (html) => html
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ').trim()

export function derivar(html) {
  const faq = [...html.matchAll(/<details>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g)]
    .map(([, q, a]) => ({ '@type': 'Question', name: limpiar(q),
      acceptedAnswer: { '@type': 'Answer', text: limpiar(a) } }))

  const bloquePasos = html.match(/<div class="pasos">([\s\S]*?)<\/div>\s*<\/div>\s*<\/section>/)
  const pasos = [...(bloquePasos?.[1] || '').matchAll(/<h3 class="h3">([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)]
    .map(([, titulo, texto], i) => ({ '@type': 'HowToStep', position: i + 1,
      name: limpiar(titulo), text: limpiar(texto), url: `${URL_BASE}#como` }))

  if (faq.length < 3) throw new Error('No encontre las preguntas en primeros.html')
  if (pasos.length !== 3) throw new Error(`Esperaba 3 pasos, encontre ${pasos.length}`)

  return [
    { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: 'es-AR',
      url: URL_BASE, mainEntity: faq },
    { '@context': 'https://schema.org', '@type': 'HowTo', inLanguage: 'es-AR',
      name: 'Cómo entrar al programa Los primeros de ANMA Hub',
      description: 'Los tres pasos para solicitar un lugar en el programa por '
        + 'invitación de ANMA Hub y empezar a operar con la información del '
        + 'comercio ya cargada.',
      totalTime: 'P30D', url: `${URL_BASE}#como`, step: pasos },
  ]
}

const render = (nodos, nl) => [
  DESDE,
  '<!-- Generado por scripts/gen-schema-primeros.mjs desde el texto visible. No editar a mano. -->',
  ...nodos.map(n => `<script type="application/ld+json">${JSON.stringify(n)}</script>`),
  HASTA,
].join(nl)

async function main() {
  const html = await fs.readFile(ARCHIVO, 'utf8')
  const nl = html.includes('\r\n') ? '\r\n' : '\n'
  const bloque = render(derivar(html), nl)

  const i = html.indexOf(DESDE)
  const j = html.indexOf(HASTA)
  const salida = i !== -1 && j !== -1
    ? html.slice(0, i) + bloque + html.slice(j + HASTA.length)
    : html.replace('</head>', `${bloque}${nl}</head>`)

  if (process.argv.includes('--check')) {
    if (salida !== html) {
      console.error('\u2718 El schema de /primeros no coincide con el texto visible.')
      console.error('  Corre: node scripts/gen-schema-primeros.mjs')
      process.exit(1)
    }
    console.log('\u2713 El schema de /primeros coincide con el texto visible.')
  } else {
    await fs.writeFile(ARCHIVO, salida)
    console.log(`\u2713 Schema regenerado: ${derivar(html)[0].mainEntity.length} preguntas y 3 pasos.`)
  }
}

// Solo corre si lo invocan directo: el suite de tests importa derivar().
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
