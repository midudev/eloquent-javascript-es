import * as fs from 'fs'
import * as PJSON from './pseudo_json.mjs'
import varify from './varify.mjs'

const file = process.argv[2]
const input = fs.readFileSync(file, 'utf8')

const included = /\n```(.*?\bincludeCode:.*)\n([^]*?\n)```/g
const files = Object.create(null)
const defaultFile = 'code/chapter/' + file.replace('.md', '.js')

for (let [, params, snippet] of input.matchAll(included)) {
  const directive = String(PJSON.parse(params).includeCode)
  const file = directive.match(/(?:\s|^)>(\S+)/)?.[1] || defaultFile
  const lines = directive.match(/top_lines:\s*(\d+)/)
  snippet = snippet.replace(/(\n|^)\s*\/\/ →.*\n/g, '$1')
  if (!file.endsWith('.mjs')) snippet = varify(snippet)
  if (directive.indexOf('strip_log') > -1) {
    snippet = snippet.replace(/(\n|^)\s*console\.log\(.*\);\n/g, '$1')
  }
  if (lines) snippet = snippet.split('\n').slice(0, Number(lines[1])).join('\n') + '\n'
  ;(files[file] ??= []).push(snippet)
}

for (const [file, parts] of Object.entries(files)) {
  // An includeCode directive may only generate source files inside code/.
  if (!/^code\/(?:[\w-]+\/)*[\w-]+\.(?:m?js|html)$/.test(file))
    throw new Error('Invalid output path: ' + file)
  let path = ''
  for (const part of file.split('/')) {
    path += (path ? '/' : '') + part
    if (fs.lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Error('Unexpected symlink: ' + path)
  }
  const text = parts.join('\n')
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) fs.writeFileSync(file, text)
}
