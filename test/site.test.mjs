import { expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { home } from '../src/seo.mjs'

const chapters = [...new Bun.Glob('[0-9][0-9]_*.md').scanSync('.')]
  .sort()
  .map((file) => file.replace(/\.md$/, '.html'))
const paths = ['', ...chapters, 'code/', 'errata.html']
const pages = new Map()
for (const path of paths) {
  const file = 'html/' + (path.endsWith('.html') ? path : path + 'index.html')
  const { window } = new JSDOM(await Bun.file(file).text(), { url: home + path })
  pages.set(path, window.document)
}
const source = await Bun.file('code/chapter_info.js').text()
const data = JSON.parse(source.slice(source.indexOf('['), source.lastIndexOf(']') + 1))
const fragments = new Set(
  data.flatMap((ch) => [String(ch.number), ...ch.exercises.map((ex) => ch.number + '.' + ex.number)]),
)

test('el sitemap contiene una sola vez cada URL canónica del libro', async () => {
  const { window } = new JSDOM(await Bun.file('html/sitemap.xml').text(), { contentType: 'application/xml' })
  expect([...window.document.querySelectorAll('url > loc')].map((node) => node.textContent)).toEqual(
    paths.map((path) => home + path),
  )
  expect(await Bun.file('html/robots.txt').text()).toContain('Sitemap: ' + home + 'sitemap.xml')
  expect([...pages.get('').querySelectorAll('.toc a')].map((a) => a.getAttribute('href'))).toEqual(chapters)
})

test('títulos, descripciones, imágenes sociales y datos estructurados coinciden con la URL', () => {
  const titles = new Set(),
    descriptions = new Set()
  for (const [path, doc] of pages) {
    const url = home + path
    const one = (selector) => {
      const nodes = doc.querySelectorAll(selector)
      expect(nodes.length, url + ' ' + selector).toBe(1)
      return nodes[0]
    }
    expect(doc.documentElement.lang).toBe('es')
    expect(one('main h1').textContent.trim()).toBeTruthy()
    expect(one('link[rel=canonical]').href).toBe(url)
    expect(one('meta[name=robots]').content).not.toContain('noindex')
    const description = one('meta[name=description]').content
    expect(description.trim()).toBeTruthy()
    expect(one('title').textContent.trim()).toBeTruthy()
    titles.add(doc.title)
    descriptions.add(description)
    for (const [attr, prefix] of [
      ['property', 'og'],
      ['name', 'twitter'],
    ]) {
      const get = (key) => one(`meta[${attr}="${prefix}:${key}"]`).content
      expect(get('title')).toBe(doc.title)
      expect(get('description')).toBe(description)
      expect(get('url')).toBe(url)
      expect(get('image')).toBe(home + 'og.jpg')
      expect(get('image:alt').trim()).toBeTruthy()
    }
    const [entity, related] = JSON.parse(one('script[type="application/ld+json"]').textContent)['@graph']
    expect(entity.url).toBe(url)
    expect(entity.description).toBe(description)
    expect(entity.inLanguage).toBe('es')
    if (path) {
      expect(related['@type']).toBe('BreadcrumbList')
      expect(related.itemListElement.map((item) => item.item)).toEqual([home, url])
    } else {
      expect(entity['@type']).toBe('Book')
      expect(entity.hasPart.map((part) => part.url)).toEqual(chapters.map((file) => home + file))
      expect(related['@type']).toBe('WebSite')
      expect(related.mainEntity['@id']).toBe(entity['@id'])
    }
    if (chapters.includes(path)) {
      expect(entity['@type']).toBe('Chapter')
      expect(entity.isPartOf['@id']).toBe(home + '#book')
      expect(entity.position).toBe(chapters.indexOf(path) + 1)
      expect(one('script[src]').getAttribute('src')).toBe('/reader.js')
      expect(doc.querySelectorAll('.sections li').length).toBe(doc.querySelectorAll('h2').length)
    }
  }
  expect(titles.size).toBe(paths.length)
  expect(descriptions.size).toBe(paths.length)
})

test('las imágenes tienen dimensiones y los enlaces internos, archivos y anclas existen', async () => {
  const resources = new Set(['og.jpg'])
  for (const [path, doc] of pages) {
    const ids = [...doc.querySelectorAll('[id]')].map((node) => node.id)
    expect(new Set(ids).size, path).toBe(ids.length)
    for (const img of doc.images) {
      expect(img.alt.trim(), img.src).toBeTruthy()
      expect(img.width).toBeGreaterThan(0)
      expect(img.height).toBeGreaterThan(0)
    }
    for (const el of doc.querySelectorAll('a[href], img, script[src], link[href]')) {
      const url = new URL(el.href || el.src)
      if (url.origin !== new URL(home).origin) continue
      const target = url.pathname.slice(1)
      expect(target).not.toBe('index.html')
      const fragment = decodeURIComponent(url.hash.slice(1))
      if (fragment && target === 'code/') expect(fragments.has(fragment), url.href).toBe(true)
      else if (fragment)
        expect(pages.get(target)?.getElementById(fragment), path + ' → ' + url.href).toBeTruthy()
      if (!pages.has(target)) resources.add(target)
    }
    expect(doc.body.textContent).not.toMatch(/\x60{3}|\{\{(?:index|figure|if |hint|id )/)
  }
  for (const ch of data) {
    for (const file of [...(ch.include || []), ...(ch.links || [])]) resources.add(file)
    for (const ex of ch.exercises) {
      resources.add(ex.file)
      if (ch.id && typeof ex.number === 'number') {
        expect(pages.get('code/').querySelector(`a[href="#${ch.number}.${ex.number}"]`)).toBeTruthy()
      }
    }
  }
  for (const file of resources) expect(await Bun.file('html/' + file).exists(), file).toBe(true)
})

test('las páginas de lectura restringen scripts y el marco de ejecución queda fuera del índice', async () => {
  for (const doc of pages.values()) {
    const policy = doc.querySelector('meta[http-equiv="Content-Security-Policy"]').content
    expect(policy).toContain("default-src 'self'")
    expect(policy).not.toContain('unsafe-eval')
    expect(doc.querySelector('script:not([src]):not([type="application/ld+json"])')).toBeNull()
  }
  for (const path of ['empty', 'author', 'backers3', 'example/message', 'example/submit']) {
    expect(await Bun.file('html/' + path + '.html').text()).toContain(
      '<meta name="robots" content="noindex">',
    )
  }
})

test('los archivos de los ejemplos y las variantes de la portada se pueden servir', async () => {
  const assets = new Set()
  const css = await Bun.file('html/css/ejs.css').text()
  for (const [, file] of css.matchAll(/url\(\.\.\/(font\/[^)]+)\)/g)) assets.add(file)
  for (const [path, doc] of pages) {
    for (const block of doc.querySelectorAll('pre.snippet')) {
      for (const match of block.textContent.matchAll(
        /\b(?:img|css|code|example)\/[\w./-]+\.(?:png|svg|jpe?g|gif|js|mjs|css|html|txt|json|zip)\b/g,
      ))
        assets.add(match[0])
    }
    for (const link of doc.querySelectorAll('a[href]')) {
      expect(link.textContent.trim(), path).not.toMatch(/^(?:https?:\/\/|aquí$)/i)
    }
  }
  for (const file of assets) expect(await Bun.file('html/' + file).exists(), file).toBe(true)
  const cover = pages.get('').querySelector('picture source')
  for (const entry of cover.srcset.split(',')) {
    const [file, size] = entry.trim().split(' ')
    const meta = await new Bun.Image(Bun.file('html/' + file)).metadata()
    expect(meta.width + 'w').toBe(size)
    expect('image/' + meta.format).toBe(cover.type)
  }
  const reader = Bun.file('html/reader.js')
  expect(reader.size).toBeGreaterThan(0)
  expect(reader.size).toBeLessThan(10000)
  expect(await Bun.file('html/runner.js').exists()).toBe(true)
})

test('los ZIP de los ejercicios contienen los archivos actuales', async () => {
  const { default: JSZip } = await import('jszip')
  const archives = new Set(
    data
      .flatMap((ch) => [...(ch.links || []), ...ch.exercises.map((ex) => ex.file)])
      .filter((path) => path.endsWith('.zip')),
  )
  for (const file of archives) {
    const zip = await JSZip.loadAsync(await Bun.file(file).arrayBuffer(), { checkCRC32: true })
    const name = file.slice(file.lastIndexOf('/') + 1, -4)
    const chapter = data.find((ch) => ch.id === name)
    const root = name + '/'
    if (chapter) {
      expect(zip.file(root + 'index.html')).toBeTruthy()
      for (const path of chapter.include) expect(zip.file(root + path), path).toBeTruthy()
    }
    for (const path of Object.keys(zip.files)) {
      expect(path.startsWith(root)).toBe(true)
      const relative = path.slice(root.length)
      if (chapter && ['index.html', 'run_with_node.js'].includes(relative)) continue
      const origin = chapter ? 'html/' + relative : file.slice(0, -4) + '/' + relative
      expect(await zip.file(path).async('uint8array'), origin).toEqual(await Bun.file(origin).bytes())
    }
  }
})

test('los ejemplos usan tipos de campo válidos y evitan contraseñas en la URL', () => {
  const snippets = pages.get('18_http.html').querySelectorAll('pre[data-language="html"]')
  const seen = new Set()
  for (const snippet of snippets) {
    if (!snippet.textContent.includes('<input')) continue
    const { window } = new JSDOM(snippet.textContent)
    for (const input of window.document.querySelectorAll('input[type]')) {
      const type = input.getAttribute('type')
      expect(input.type).toBe(type)
      seen.add(type)
      if (type === 'password' && input.form) {
        expect(input.form.method).toBe('post')
        expect(snippet.textContent).toContain('preventDefault()')
      }
    }
    window.close()
  }
  for (const type of ['text', 'password', 'checkbox', 'color', 'date', 'radio', 'file'])
    expect(seen.has(type)).toBe(true)
})

test('las soluciones HTML cargan sus recursos desde esta edición', async () => {
  for (const ch of data) {
    for (const ex of ch.exercises.filter((ex) => ex.type === 'html')) {
      const { window } = new JSDOM(await Bun.file(ex.file).text(), { url: home + ex.file })
      for (const node of window.document.querySelectorAll('script[src],link[href],img[src]')) {
        const url = new URL(node.src || node.href)
        expect(url.origin).toBe(new URL(home).origin)
        expect(await Bun.file('html' + url.pathname).exists(), url.href).toBe(true)
      }
      window.close()
    }
  }
})
