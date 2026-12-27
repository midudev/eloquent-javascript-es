const chapters = [
  [
    'Introducción a la programación',
    'Descubre qué significa programar y cómo se transforma una idea en instrucciones. Conoce la estructura del libro y cómo practicar con sus ejemplos.',
  ],
  [
    'Valores y tipos en JavaScript',
    'Distingue números, cadenas, booleanos y valores vacíos en JavaScript. Prueba los operadores y comprueba cuándo ocurre una conversión automática.',
  ],
  [
    'Estructura de un programa',
    'Combina expresiones, variables, condiciones y bucles en JavaScript. Practica el flujo de control con un triángulo, FizzBuzz y un tablero.',
  ],
  [
    'Funciones en JavaScript',
    'Define funciones con parámetros y valores de retorno. Explora el alcance de las variables, los cierres y la recursión con ejemplos en JavaScript.',
  ],
  [
    'Objetos y arrays en JavaScript',
    'Organiza datos en objetos y arrays. Usa un diario de actividades para buscar correlaciones y descubre cómo funcionan las referencias en JavaScript.',
  ],
  [
    'Funciones de orden superior',
    'Aprende a pasar funciones como argumentos y a devolverlas como resultado. Usa map, filter y reduce para analizar conjuntos de datos en JavaScript.',
  ],
  [
    'Clases y prototipos en JavaScript',
    'Explora métodos, prototipos y clases en JavaScript. Implementa una interfaz de iteración y descubre cómo compartir comportamiento entre objetos.',
  ],
  [
    'Un robot de reparto en JavaScript',
    'Programa un robot que reparte paquetes en un pueblo. Representa las carreteras con un grafo y compara estrategias para encontrar rutas más cortas.',
  ],
  [
    'Errores y depuración en JavaScript',
    'Localiza errores en un programa con pruebas y herramientas de depuración. Practica el manejo de excepciones con try, catch y finally en JavaScript.',
  ],
  [
    'Expresiones regulares en JavaScript',
    'Crea patrones de búsqueda con grupos, repeticiones y alternativas. Extrae datos, valida cadenas y sustituye texto con expresiones regulares.',
  ],
  [
    'Módulos de JavaScript',
    'Divide un programa en módulos con interfaces pequeñas. Compara los módulos de JavaScript y CommonJS y aprende a gestionar sus dependencias.',
  ],
  [
    'Programación asíncrona',
    'Sigue el recorrido de una operación asíncrona en JavaScript. Combina promesas, async y await y aprende a propagar los errores entre tareas.',
  ],
  [
    'Crear un lenguaje de programación',
    'Construye Egg, un pequeño lenguaje interpretado en JavaScript. Analiza expresiones, evalúa programas y añade variables y funciones al intérprete.',
  ],
  [
    'JavaScript en el navegador',
    'Descubre cómo se comunican navegador y servidor. Recorre la estructura de una página HTML e incorpora JavaScript mediante etiquetas script.',
  ],
  [
    'El DOM en JavaScript',
    'Recorre el árbol de un documento HTML con JavaScript. Selecciona elementos del DOM, cambia atributos y estilos y crea nuevos nodos desde el código.',
  ],
  [
    'Manejo de eventos en JavaScript',
    'Responde a clics, teclas y movimientos del puntero con addEventListener. Aprende cómo se propagan los eventos y cómo cancelar la acción por defecto.',
  ],
  [
    'Juego de plataformas en JavaScript',
    'Construye un juego de plataformas con JavaScript. Diseña los niveles, procesa el movimiento del jugador y detecta colisiones en cada fotograma.',
  ],
  [
    'Dibujar con canvas en JavaScript',
    'Dibuja líneas, curvas, texto e imágenes en un canvas de HTML. Combina transformaciones y animación para representar un juego con JavaScript.',
  ],
  [
    'HTTP y formularios en JavaScript',
    'Envía peticiones HTTP con fetch y procesa sus respuestas. Lee campos de formularios, maneja archivos y guarda información localmente en el navegador.',
  ],
  [
    'Un editor de píxeles en JavaScript',
    'Crea un editor de píxeles con herramientas de dibujo y relleno. Implementa un historial para deshacer cambios y guarda el resultado como imagen.',
  ],
  [
    'Node.js y servidores HTTP',
    'Ejecuta JavaScript fuera del navegador con Node.js. Lee y escribe archivos, trabaja con flujos de datos y crea un servidor HTTP paso a paso.',
  ],
  [
    'Una web para compartir habilidades',
    'Conecta un cliente web con un servidor de Node.js. Publica propuestas de charlas, añade comentarios y sincroniza los cambios entre visitantes.',
  ],
]

export const home = 'https://www.eloquentjavascript.es/'
const siteName = 'Eloquent JavaScript en español'
const author = { '@type': 'Person', name: 'Marijn Haverbeke' }
const book = {
  '@type': 'Book',
  '@id': home + '#book',
  name: 'Eloquent JavaScript',
  url: home,
  inLanguage: 'es',
  bookEdition: '4',
  author,
  translator: { '@type': 'Person', name: 'midudev', url: 'https://www.twitch.tv/midudev' },
  image: home + 'img/cover.jpg',
  isAccessibleForFree: true,
  license: 'https://creativecommons.org/licenses/by-nc/3.0/',
  translationOfWork: {
    '@type': 'Book',
    name: 'Eloquent JavaScript',
    inLanguage: 'en',
    url: 'https://eloquentjavascript.net/',
  },
}

export function escape(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function pageHead({
  path = '',
  name,
  title,
  description,
  entity,
  image = 'og.jpg',
  type = 'website',
}) {
  const url = home + path
  const graph = [
    { ...entity, name, url, description, inLanguage: 'es', isAccessibleForFree: true, image: home + image },
  ]
  if (!path) {
    graph.push({
      '@type': 'WebSite',
      '@id': home + '#website',
      name: siteName,
      alternateName: 'JavaScript elocuente',
      url: home,
      inLanguage: 'es',
      mainEntity: { '@id': book['@id'] },
    })
  } else {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: book.name, item: home },
        { '@type': 'ListItem', position: 2, name, item: url },
      ],
    })
  }
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll(
    '<',
    '\\u003c',
  )
  const share = {
    title,
    description,
    url,
    image: home + 'og.jpg',
    'image:alt': 'Eloquent JavaScript en español, cuarta edición',
  }
  const og = {
    ...share,
    type,
    site_name: siteName,
    locale: 'es_ES',
    'image:type': 'image/jpeg',
    'image:width': 1920,
    'image:height': 1080,
  }
  const twitter = { ...share, card: 'summary_large_image' }
  return `<meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <title>${escape(title)}</title>
  <meta name="description" content="${escape(description)}">
  <meta name="robots" content="max-image-preview:large">
  <link rel="canonical" href="${escape(url)}">
  ${Object.entries(og)
    .map(([key, value]) => `<meta property="og:${key}" content="${escape(value)}">`)
    .join('\n  ')}
  ${Object.entries(twitter)
    .map(([key, value]) => `<meta name="twitter:${key}" content="${escape(value)}">`)
    .join('\n  ')}
  <script type="application/ld+json">${json}</script>
  <link rel="preload" href="/font/cinzel_bold.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/css/ejs.css">`
}

export function chapterHead(number, file, name, image) {
  const [topic, description] = chapters[number]
  const path = file + '.html'
  return pageHead({
    path,
    name,
    title: topic + ' | Eloquent JavaScript',
    description,
    image,
    type: 'article',
    entity: {
      '@type': 'Chapter',
      '@id': home + path + '#chapter',
      author,
      position: number + 1,
      isPartOf: book,
    },
  })
}

export function bookHead(contents) {
  return pageHead({
    name: book.name,
    title: 'Eloquent JavaScript en español | Libro gratis, 4.ª edición',
    description:
      'Lee gratis Eloquent JavaScript de Marijn Haverbeke en español. Practica con ejemplos interactivos y ejercicios resueltos o descarga el libro en PDF y EPUB.',
    image: 'img/cover.jpg',
    entity: {
      ...book,
      hasPart: contents.map(({ id, title }) => ({
        '@type': 'Chapter',
        '@id': home + id + '.html#chapter',
        name: title,
        url: home + id + '.html',
      })),
    },
  })
}
