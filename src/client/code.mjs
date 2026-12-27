import { EditorView, keymap } from '@codemirror/view'
import { language } from '@codemirror/language'
import { EditorState, Facet } from '@codemirror/state'
import { createState, updateLanguage } from './editor.mjs'
import { Sandbox } from './frame.mjs'

const contextFacet = Facet.define({ combine: vs => vs[0] })

function guessType (doc) {
  let scan
  if (typeof doc === 'string') {
    scan = doc
  } else {
    for (let i = 1; i <= doc.lines; i++) {
      const line = doc.line(i).text
      if (/\S/.test(line)) { scan = line; break }
    }
  }
  return /^[\s\w]*</.test(scan) ? 'html' : 'javascript'
}

const modeGuesser = EditorState.transactionExtender.of(tr => {
  let guessed
  if (tr.docChanged && tr.startState.facet(contextFacet).type == null &&
      (guessed = guessType(tr.newDoc)) != tr.startState.facet(language).name) { return { effects: updateLanguage(guessed) } }
  return null
})

class CodeSandbox {
  constructor () {
    this.extensions = [
      keymap.of([
        { key: 'Ctrl-Enter', run: () => { this.runCode(); return true } },
        { key: 'Cmd-Enter', run: () => { this.runCode(); return true } }
      ]),
      modeGuesser
    ]
    this.editor = new EditorView({
      state: createState('', 'javascript', [
        this.extensions,
        contextFacet.of({ include: [], mode: null })
      ]),
      parent: document.querySelector('#editor')
    })

    this.output = new Sandbox.Output(document.querySelector('.sandbox-output'))
    this.sandbox = null

    this.chapters = document.querySelector('#chapters')
    chapterData.forEach(chapter => {
      this.chapters.appendChild(opt(chapter.number, chapter.number + '. ' + chapter.title))
      chapter.exercises.forEach(exercise => {
        exercise.chapter = chapter
      })
    })
    this.chapters.addEventListener('change', () => {
      this.selectChapter(this.chapters.value)
      document.location.hash = '#' + this.chapters.value
    })

    this.per = document.querySelector('#per_chapter')
    this.per.addEventListener('change', () => {
      this.selectContext(this.per.value)
      document.location.hash = '#' + (this.per.value == 'box' ? this.chapters.value : this.per.value)
    })
    this.fileList = document.querySelector('#files')
    this.fileInfo = document.querySelector('#fileInfo')
    this.runLocally = document.querySelector('#runLocally')
    this.localFileList = document.querySelector('#local-files')

    this.runButton = document.querySelector('#run')
    this.runButton.addEventListener('click', () => this.runCode())

    document.querySelector('#solution').addEventListener('click', () => {
      const context = this.editor.state.facet(contextFacet)
      this.setEditorState(context.solution, context)
    })

    this.selectChapter(0, 'box')
    this.parseFragment()
    addEventListener('hashchange', () => this.parseFragment())
    document.querySelector('.exercise-list').addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]')
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      document.location.hash = link.hash
      this.parseFragment()
      this.editor.focus()
      document.querySelector('.controls').scrollIntoView()
    })
  }

  setEditorState (code, context) {
    this.editor.setState(createState(code, context.type || guessType(code), [this.extensions, contextFacet.of(context)]))
  }

  selectContext (value) {
    this.output.clear()
    this.clearSandbox()
    const chapter = getChapter(this.chapters.value); let visible
    if (value == 'box') {
      let code = (this.chapters.value < 20 || this.chapters.value > 21)
        ? 'Escribe aquí tu código para el capítulo ' + chapter.number
        : "Los ejemplos de Node.js se ejecutan en tu equipo"
      const guessed = guessType(chapter.start_code)
      if (guessed == 'javascript') { code = '// ' + code } else { code = '<!-- ' + code + ' -->' }
      if (chapter.start_code) code += '\n\n' + chapter.start_code
      this.setEditorState(code, { include: chapter.include })
      visible = 'box'
    } else {
      const exercise = findExercise(value, chapter)
      if (exercise.goto) {
        document.location = exercise.goto
        return
      }
      this.setEditorState(exercise.code, {
        include: chapter.include,
        solution: exercise.solution,
        type: exercise.type
      })
      visible = 'exercise'
      const link = document.querySelector('#download')
      link.download = exercise.file.split('/').pop()
      if (exercise.type === 'html') {
        // A saved HTML example still needs to resolve the book's scripts, styles and images.
        const html = exercise.solution.replace('<!doctype html>', `<!doctype html>\n<meta charset="utf-8">\n<base href="${location.origin}/">`)
        link.href = 'data:text/plain;charset=UTF-8,' + encodeURIComponent(html)
      } else {
        link.href = '/' + exercise.file
      }
    }
    ['box', 'exercise'].forEach(id => {
      document.querySelector('#' + id + '_info').style.display =
        (id == visible ? '' : 'none')
    })
  }

  clearSandbox () {
    if (this.sandbox) {
      this.sandbox.destroy()
      this.sandbox = null
    }
  }

  runCode () {
    if (this.runButton.disabled) return
    this.clearSandbox()
    const val = this.editor.state.doc.toString(); const type = this.editor.state.facet(language).name
    const context = this.editor.state.facet(contextFacet)
    this.output.clear()
    this.sandbox = Sandbox.create({
      loadFiles: hasIncludes(val, context.include) ? [] : context.include,
      output: this.output,
      place: type === 'html' ? node => this.output.div.before(node) : null
    })
    this.sandbox.execute(val, this.output, {html: type === 'html'})
  }

  selectChapter (number, context) {
    this.per.textContent = ''
    const chapter = getChapter(number)
    this.runButton.disabled = chapter.number === 20 || chapter.number === 21
    this.runButton.textContent = this.runButton.disabled ? 'Ejecución local con Node.js' : 'Ejecutar código'
    if (chapter.exercises.length) {
      this.per.appendChild(opt('box', 'Elige un ejercicio'))
      chapter.exercises.forEach(exercise => {
        const num = chapter.number + '.' + exercise.number
        this.per.appendChild(opt(num, num + ' ' + exercise.name))
      })
    } else {
      this.per.appendChild(opt('box', 'Este capítulo no tiene ejercicios'))
    }
    this.fileInfo.style.display = this.runLocally.style.display = 'none'
    this.fileList.textContent = this.localFileList.textContent = ''
    if (chapter.links) {
      chapter.links.forEach((file, i) => {
        if (!i) this.runLocally.style.display = ''
        addItem(this.localFileList, file)
      })
    }
    if (chapter.include) {
      chapter.include.forEach((file, i) => {
        if (!i) this.fileInfo.style.display = ''
        if (!/(^|\/)_/.test(file)) addItem(this.fileList, file)
      })
    }
    this.selectContext(context || 'box')
  }

  parseFragment () {
    const hash = document.location.hash.slice(1)
    let valid = /^(0|[1-9]\d?)(?:\.(\d+(?:\[3\])?))?$/.exec(hash)
    let chapter, exercise
    if (valid) {
      chapter = getChapter(Number(valid[1]))
      exercise = chapter && valid[2] && findExercise(hash, chapter)
      if (!chapter || valid[2] && !exercise) valid = null
    }
    if (valid) {
      const perValue = exercise ? hash : 'box'; let setPer = false
      if (this.chapters.value != valid[1]) {
        this.chapters.value = valid[1]
        this.selectChapter(Number(valid[1]), perValue)
        setPer = true
      }
      if (this.per.value != perValue) {
        this.per.value = perValue
        if (!setPer) this.selectContext(perValue)
      }
      return true
    }
  }
}

function hasIncludes (code, include) {
  if (!include) return true

  const re = /<script src="([^"]*)"><\/script>/g; let m
  const found = []
  while ((m = re.exec(code))) found.push(m[1])
  return include.every(s => found.indexOf(s) > -1)
}

function opt (value, label) {
  const node = document.createElement('option')
  node.value = value
  node.textContent = label || value
  return node
}

function getChapter (number) {
  for (let i = 0; i < chapterData.length; i++) {
    if (chapterData[i].number == number) { return chapterData[i] }
  }
}

function addItem (container, link) {
  const li = container.appendChild(document.createElement('li'))
  const a = li.appendChild(document.createElement('a'))
  a.href = '../' + link
  a.textContent = link.replace(/^code\//, '')
}

function findExercise (id, chapter) {
  const parts = id.split('.')
  if (!chapter) chapter = getChapter(parts[0])
  for (let i = 0; i < chapter.exercises.length; i++) {
    if (chapter.exercises[i].number == parts[1]) { return chapter.exercises[i] }
  }
}

if (document.querySelector("#editor")) { window.codeSandbox = new CodeSandbox() }
