import { bookHead, escape, home, pageHead } from './seo.mjs'
import { chapterData, editorData } from './chapter_info.mjs'

await Bun.write('code/chapter_info.js', editorData)
const chapters = chapterData.filter((c) => c.id)
const downloads = 'https://pub-97d2f14809854ff1870055724c829992.r2.dev/'
const parts = { 1: 'Lenguaje', 13: 'Navegador', 20: 'Node.js' }

// Keep the full-size JPEG as the original book cover and fallback.
const cover = 'img/cover.jpg'
const widths = [320, 560, 848]
const covers = await Promise.all(
  widths.map(async (width) => {
    const file = 'img/cover-' + width + '.webp'
    await new Bun.Image(Bun.file(cover)).resize(width).webp({ quality: 86 }).write(file)
    return file + ' ' + width + 'w'
  }),
)

function writePage(path, head, body) {
  return Bun.write(
    'html/' + path,
    `<!doctype html>
<html lang="es">
<head>
  ${head}
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`,
  )
}

const toc = chapters
  .map(({ number, title, id }) => {
    const part = parts[number]
    return `      <li>${part ? `<span class="part">${part}</span>` : ''}<a href="${id}.html">${escape(title)}</a></li>`
  })
  .join('\n')

await writePage(
  'index.html',
  bookHead(chapters),
  `<article class="home">
  <header id="cover">
    <h1>Eloquent JavaScript en español</h1>
    <p class="edition">4.ª edición · 2024</p>
    <p>Aprende a programar en JavaScript con el libro de Marijn Haverbeke, traducido por <a href="https://www.twitch.tv/midudev">midudev</a>. Lee gratis los 21 capítulos, ejecuta los ejemplos y practica con los ejercicios y sus soluciones.</p>
    <p class="reading"><a href="00_intro.html">Empezar a leer</a> · <a href="#contents">Índice</a> · <a href="#downloads">Descargas</a></p>
    <a href="${downloads}book.pdf">
      <picture>
        <source type="image/webp" srcset="${covers.join(', ')}" sizes="(max-width: 360px) calc(100vw - 40px), (max-width: 950px) 320px, 480px">
        <img src="${cover}" width="848" height="1100" fetchpriority="high" alt="Descargar el PDF de Eloquent JavaScript en español, cuarta edición">
      </picture>
    </a>
  </header>
  <div>
    <nav id="contents" aria-labelledby="toc-title">
      <h2 id="toc-title">Índice del libro</h2>
      <ol class="toc" start="0">
${toc}
      </ol>
    </nav>
    <section id="downloads">
      <h2 id="links">Descargas gratuitas</h2>
      <ul>
        <li><a href="${downloads}book.pdf">PDF del libro</a> y <a href="${downloads}book_mobile.pdf">PDF para móviles</a></li>
        <li><a href="${downloads}book.epub">Libro en EPUB</a></li>
        <li><a href="${downloads}book.mobi">Libro en MOBI (Kindle)</a></li>
      </ul>
      <h2>Recursos</h2>
      <ul>
        <li><a href="/code/">Editor de JavaScript y soluciones de los ejercicios</a></li>
        <li><a href="errata.html">Erratas y correcciones</a></li>
        <li><a href="https://eloquentjavascript.net/" hreflang="en">Libro original en inglés</a> y <a href="https://nostarch.com/eloquent-javascript-4th-edition" hreflang="en">edición impresa en inglés</a></li>
      </ul>
    </section>
  </div>
  <footer>
    <p>El libro se publica con una <a rel="license" href="https://creativecommons.org/licenses/by-nc/3.0/">licencia Creative Commons Atribución-NoComercial</a>. El código también está disponible bajo la <a href="/code/LICENSE">licencia MIT</a>.</p>
    <p>Portada de <a href="https://www.pechane.com/">Péchane Sumi-e</a> e ilustraciones de <a href="https://www.madalinatantareanu.com/">Madalina Tantareanu</a>. Arte píxel de los capítulos 7 y 16 de Antonio Perdomo Pastor. Diagramas del capítulo 9 generados con <a href="https://regexper.com/">regexper.com</a> de Jeff Avallone. Fotografía del pueblo del capítulo 11 de Fabrice Creuzot. Concepto del juego del capítulo 16 de <a href="https://www.lessmilk.com/">Thomas Palef</a>.</p>
  </footer>
</article>`,
)

const editor = pageHead({
  path: 'code/',
  name: 'Editor de JavaScript y soluciones de los ejercicios',
  title: 'Ejercicios de JavaScript y soluciones | Eloquent JavaScript',
  description:
    'Practica JavaScript en el navegador con los ejercicios de Eloquent JavaScript en español. Edita el código, ejecútalo y compara tu solución con la del libro.',
  entity: {
    '@type': 'WebApplication',
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web',
  },
})

const exercises = chapters
  .map(({ number, title, id, exercises }) => {
    const links = exercises
      .filter((ex) => !String(ex.number).includes('['))
      .map((ex) => `<li><a href="#${number}.${ex.number}">${escape(ex.name)}</a></li>`)
    if (!links.length) return ''
    return `    <li><a href="/${id}.html">${number}. ${escape(title)}</a><ul>${links.join('')}</ul></li>`
  })
  .filter(Boolean)
  .join('\n')

await writePage(
  'code/index.html',
  editor,
  `<article class="workshop">
  <a href="/">Eloquent JavaScript en español</a>
  <h1>Editor de JavaScript y soluciones de los ejercicios</h1>
  <p>Elige un capítulo y un ejercicio, edita el código y ejecútalo en el navegador. Los proyectos de Node.js se ejecutan en tu equipo.</p>
  <noscript>Activa JavaScript para usar el editor. Puedes seguir leyendo los capítulos desde el índice de ejercicios.</noscript>
  <div class="controls">
    <label>Capítulo <select id="chapters"></select></label>
    <label>Ejercicio <select id="per_chapter"></select></label>
    <button id="run" type="button">Ejecutar código</button>
  </div>
  <div class="editor-wrap">
    <div id="editor"></div>
    <div class="sandbox-output" id="output" aria-live="polite"></div>
  </div>
  <p id="exercise_info">Cuando hayas terminado, puedes <button id="solution" type="button">ver la solución</button> o <a id="download">descargarla</a>.</p>
  <p id="box_info">Puedes pegar aquí los ejemplos del capítulo. Solo ejecuta código que entiendas. El almacenamiento de los ejemplos se reinicia al volver a ejecutarlos en este editor.</p>
  <div id="runLocally">Archivos para ejecutar el proyecto en tu equipo
    <ul id="local-files"></ul>
  </div>
  <div id="fileInfo">Código y datos del capítulo
    <ul id="files"></ul>
  </div>
  <nav aria-labelledby="exercises">
    <h2 id="exercises">Ejercicios por capítulo</h2>
    <ul class="exercise-list">
${exercises}
    </ul>
  </nav>
</article>
<script src="/code/chapter_info.js" defer></script>
<script type="module" src="/ejs.js"></script>`,
)

await writePage(
  'errata.html',
  pageHead({
    path: 'errata.html',
    name: 'Erratas y correcciones',
    title: 'Erratas de Eloquent JavaScript en español | 4.ª edición',
    description:
      'Consulta las erratas de la cuarta edición de Eloquent JavaScript y aprende cómo comunicar errores en la traducción al español o en los ejemplos de código.',
    entity: { '@type': 'WebPage' },
  }),
  `<article>
  <a href="/">Eloquent JavaScript en español</a>
  <h1>Erratas de la cuarta edición</h1>
  <h2>Traducción al español</h2>
  <p>Si encuentras una errata, consulta los <a href="https://github.com/midudev/eloquent-javascript-es/issues">problemas registrados en GitHub</a>. Para comunicar un error nuevo, incluye el enlace al capítulo, el fragmento afectado y la corrección que propones.</p>
  <p>También puedes <a href="https://github.com/midudev/eloquent-javascript-es#readme">colaborar en la traducción</a> editando el archivo Markdown del capítulo.</p>
  <h2>Libro original en inglés</h2>
  <p>Consulta las <a href="https://eloquentjavascript.net/errata.html" hreflang="en">erratas de la cuarta edición original</a> y las de ediciones anteriores
    (<a href="https://eloquentjavascript.net/1st_edition/errata.html">primera</a>,
    <a href="https://eloquentjavascript.net/2nd_edition/errata.html">segunda</a> y
    <a href="https://eloquentjavascript.net/3rd_edition/errata.html">tercera</a>).</p>
</article>`,
)

const urls = ['', ...chapters.map((c) => c.id + '.html'), 'code/', 'errata.html']
await Bun.write(
  'html/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((path) => `  <url><loc>${home + path}</loc></url>`).join('\n')}
</urlset>
`,
)
await Bun.write('html/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${home}sitemap.xml\n`)
