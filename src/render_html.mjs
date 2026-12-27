import { chapterHead, escape, home } from './seo.mjs'
import { imageSize } from 'image-size'
import * as PJSON from './pseudo_json.mjs'
import { transformTokens } from './transform.mjs'
import markdown from './markdown.mjs'
import * as fs from 'fs'
import { dirname } from 'path'
import { fileURLToPath } from 'url'
import moldTemplate from 'mold-template'
import { highlightCode, classHighlighter } from '@lezer/highlight'
import { Tree } from '@lezer/common'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { css } from '@codemirror/lang-css'
import { StreamLanguage } from '@codemirror/language'
import { http } from '@codemirror/legacy-modes/mode/http'

const mold = new moldTemplate()

let file; let epub = false
for (const arg of process.argv.slice(2)) {
  if (arg == '--epub') epub = true
  else if (file) throw new Error('Multiple input files')
  else file = arg == '-' ? '/dev/stdin' : arg
}
if (!file) throw new Error('No input file')
const chapter = /^\d{2}_([^.]+)/.exec(file) || [null, 'hints']

const { tokens, metadata } = transformTokens(markdown.parse(fs.readFileSync(file, 'utf8'), {}), {
  defined: epub ? ['book', 'html'] : ['interactive', 'html'],
  strip: epub ? 'hints' : '',
  takeTitle: true,
  index: false
})

const close = epub ? '/' : ''
const dir = dirname(fileURLToPath(import.meta.url))

const chapters = fs.readdirSync(dir + '/..')
  .filter(file => /^\d{2}_\w+\.md$/.test(file))
  .sort()
  .map(file => /^\d{2}_(\w+)\.md$/.exec(file)[1])
if (epub) chapters.push('hints')

// FIXME http highlighting

const parsers = {
  css: css().language.parser,
  html: html().language.parser,
  javascript: javascript().language.parser,
  json: javascript().language.parser.configure({ top: 'SingleExpression' }),
  http: StreamLanguage.define(http).parser
}

const styled = 'keyword atom number definition variableName2 typeName comment string string2 invalid meta'
  .split(' ').map(n => 'tok-' + n)

function highlight (lang, text) {
  let result = ''; const parser = parsers[lang]; const tree = parser ? parser.parse(text) : Tree.empty
  highlightCode(text, tree, classHighlighter, (code, cls) => {
    const esc = escape(code)
    cls = cls.replace(/([\w-]+)\s*/g, (m, style) => styled.includes(style) ? m : '')
    result += cls ? `<span class="${cls}">${esc}</span>` : esc
  }, () => result += '\n')
  return result
}

function maybeSplitInlineCode (html) {
  if (html.length <= 16) return html
  return html.replace(/[./](?!\/)/g, `$&<wbr${close}>`)
}

const sections = []
let chapterImage
const seenIDs = Object.create(null)
function anchor (token) {
  let id = token.hashID
  if (id in seenIDs) {
    for (let i = 1; ; i++) {
      const ext = id + '_' + i
      if (!(ext in seenIDs)) { id = ext; break }
    }
  }
  seenIDs[id] = true
  token.anchorID = id
  const label = epub ? 'role="presentation"' : 'aria-label="Enlace permanente" aria-hidden="true"'
  return `<a class="${id.charAt(0)}_ident" id="${id}" href="#${id}" tabindex="-1" ${label}></a>`
}

function attrs (token) {
  return token.attrs ? token.attrs.map(([name, val]) => ` ${name}="${escape(String(val))}"`).join('') : ''
}

let linkedChapter = null

const renderer = {
  fence (token) {
    const config = /\S/.test(token.info) ? PJSON.parse(token.info) : {}
    if (config.hidden) return ''
    const lang = config.lang || 'javascript'; const tab = !epub || lang == 'html' || lang == 'javascript' ? ' tabindex="0"' : ''
    return `\n\n<pre${attrs(token)}${tab} class="snippet" data-language="${escape(lang)}" ${config.focus ? ' data-focus="true"' : ''}${config.sandbox ? ` data-sandbox="${escape(config.sandbox)}"` : ''}${config.meta ? ` data-meta="${escape(config.meta)}"` : ''}>${anchor(token)}${highlight(lang, token.content.trimRight())}</pre>`
  },

  hardbreak () { return `<br${close}>` },
  softbreak () { return ' ' },

  text (token) {
    let { content } = token
    if (linkedChapter != null) content = content.replace(/\?/g, linkedChapter)
    return escape(content)
  },

  paragraph_open (token) { return `\n\n<p${attrs(token)}>${anchor(token)}` },
  paragraph_close () { return '</p>' },

  heading_open (token) { return `\n\n<${token.tag}${attrs(token)}>${anchor(token)}` },
  heading_close (token) { return `</${token.tag}>` },

  bullet_list_open (token) { return `\n\n<ul${attrs(token)}>` },
  bullet_list_close () { return '</ul>' },

  ordered_list_open (token) { return `\n\n<ol${attrs(token)}>` },
  ordered_list_close () { return '\n\n</ol>' },

  list_item_open () { return '\n\n<li>' },
  list_item_close () { return '</li>' },

  table_open () { return epub ? '\n\n<table>' : '\n\n<table tabindex="0">' },
  table_close () { return '\n\n</table>' },
  tbody_open () { return '' },
  tbody_close () { return '' },
  tr_open () { return '\n\n<tr>' },
  tr_close () { return '\n\n</tr>' },
  td_open () { return '<td>' },
  td_close () { return '</td>' },

  html_block (token) { return token.content },

  code_inline (token) { return `<code>${maybeSplitInlineCode(escape(token.content))}</code>` },

  strong_open () { return '<strong>' },
  strong_close () { return '</strong>' },

  em_open () { return '<em>' },
  em_close () { return '</em>' },

  sub_open () { return '<sub>' },
  sub_close () { return '</sub>' },

  sup_open () { return '<sup>' },
  sup_close () { return '</sup>' },

  link_open (token) {
    const alt = token.attrGet('alt'); let href = token.attrGet('href')
    if (!epub && href.startsWith(home)) href = '/' + href.slice(home.length).replace(/^[/\\]+/, '')
    const maybeChapter = /^(\w+)(#.*)?$/.exec(href)
    if (maybeChapter && chapters.includes(maybeChapter[1])) {
      let number = ''
      if (maybeChapter[1] != 'hints') {
        linkedChapter = chapters.indexOf(maybeChapter[1])
        number = pad(linkedChapter) + '_'
      }
      href = number + maybeChapter[1] + (epub ? '.xhtml' : '.html') + (maybeChapter[2] || '')
    }
    return `<a href="${escape(href)}"${alt ? ` alt="${escape(alt)}"` : ''}>`
  },
  link_close () { linkedChapter = null; return '</a>' },

  inline (token) { return renderArray(token.children) },

  meta_figure (token) {
    const { url, alt, chapter } = token.args[0]
    const className = !chapter ? null : 'chapter' + (chapter == 'true' ? '' : ' ' + chapter)
    let size = ""
    if (!epub) {
      const { width, height } = imageSize(fs.readFileSync(url))
      if (chapter) chapterImage = url
      size = ` width="${width}" height="${height}" ${chapter ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}`
    }
    return `<figure${attrs(token)}${className ? ` class="${escape(className)}"` : ''}><img src="${escape(url)}" alt="${escape(alt)}"${size}${close}></figure>`
  },

  meta_quote_open () { return '\n\n<blockquote>' },
  meta_quote_close (token) {
    const { author, title } = token.args[0] || {}
    return (author ? `\n\n<footer>${escape(author)}${title ? `, <cite>${escape(title)}</cite>` : ''}</footer>` : '') +
      '\n\n</blockquote>'
  },
  meta_keyname_open () { return '<span class="keyname">' },
  meta_keyname_close () { return '</span>' },

  meta_hint_open () { return '\n\n<details class="solution"><summary>Mostrar pistas...</summary><div class="solution-text">' },
  meta_hint_close () { return '\n\n</div></details>' }
}

function renderArray (tokens) {
  let result = ''
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]; const f = renderer[token.type]
    if (!f) throw new Error('No render function for ' + token.type)
    result += f(token)
    if (!epub && token.type === 'heading_open' && token.tag === 'h2') {
      const title = tokens[i + 1].children.map(child => child.content).join('')
      sections.push(`<li><a href="#${token.anchorID}">${escape(title)}</a></li>`)
    }
  }
  return result
}

function pad (n) {
  return (n < 10 ? '0' : '') + n
}

metadata.content = renderArray(tokens)
let index
if (chapter && (index = chapters.indexOf(chapter[1])) > -1) {
  metadata.page = { type: 'chapter', number: index, load_files: metadata.load_files }
  metadata.file = `${pad(index)}_${chapters[index]}`

  if (index > 0) metadata.prev_link = `${pad(index - 1)}_${chapters[index - 1]}`
  if (index < chapters.length - 1) metadata.next_link = `${pad(index + 1)}_${chapters[index + 1]}`
} else {
  metadata.page = { type: 'hints' }
}

if (!epub) {
  const chapterTitle = file => file && fs.readFileSync(file + '.md', 'utf8').match(/^# (.+)$/m)[1]
  metadata.head = chapterHead(index, metadata.file, metadata.title, chapterImage)
  metadata.sections = sections.join('\n')
  metadata.prevTitle = chapterTitle(metadata.prev_link)
  metadata.nextTitle = chapterTitle(metadata.next_link)
  metadata.editorLabel = sections.some(section => section.includes('>Ejercicios</a>')) ? 'Ejercicios y soluciones del capítulo' : 'Abrir el editor de código'
}

const template = mold.bake('chapter', fs.readFileSync(dir + `/${epub ? 'epub_' : ''}chapter.html`, 'utf8'))

console.log(template(metadata))
