// The book and CodeMirror stay in the top-level document. Only the isolated
// frame evaluates examples, imports packages or renders user-supplied HTML.
export class Sandbox {
  static Output = class {
    constructor(div) {
      this.div = div
    }
    clear() {
      this.div.replaceChildren()
    }
    error(error) {
      const pre = document.createElement('pre')
      pre.className = 'sandbox-output-error'
      pre.textContent = String(error)
      this.div.append(pre)
    }
  }

  static create(options) {
    return new Sandbox(options)
  }

  constructor({ loadFiles, place, output, initialHTML }) {
    const frame = (this.frame = document.createElement('iframe'))
    const { port1, port2 } = new MessageChannel()
    this.port = port1
    this.output = output
    this.preview = !!place
    this.id = 0
    this.lines = new Map()
    frame.title = 'Resultado del código'
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-downloads allow-modals')
    frame.src = '/empty.html'
    frame.style.height = place ? '80px' : '0'
    frame.tabIndex = place ? 0 : -1
    if (!place) frame.style.border = 'none'
    const timeout = setTimeout(
      () => output.error('No se pudo cargar el entorno. Vuelve a intentarlo.'),
      15000,
    )
    this.stopTimer = () => clearTimeout(timeout)
    frame.addEventListener('load', () => {
      if (this.started) {
        this.navigated = true
        frame.style.height = '240px'
        frame.tabIndex = 0
        return
      }
      this.started = true
      // An opaque origin requires "*". Only transfer a port to this frame,
      // never accept window messages as commands in the parent.
      frame.contentWindow.postMessage({ loadFiles, initialHTML }, '*', [port2])
    })
    port1.onmessage = ({ data }) => {
      this.stopTimer()
      if (data?.type === 'resize' && Number.isFinite(data.height)) {
        frame.style.height = Math.min(500, Math.max(this.preview ? 80 : 0, data.height)) + 'px'
        frame.tabIndex = this.preview || data.height > 0 ? 0 : -1
      } else if (data?.type === 'error' && typeof data.message === 'string') {
        this.output.error(data.message)
      } else if (
        data?.type === 'line' &&
        data.id === this.id &&
        Number.isSafeInteger(data.index) &&
        data.index >= 0 &&
        data.index < 1000
      ) {
        const node = renderLine(data.line, (action) => port1.postMessage({ action }))
        if (!node) return
        const current = this.lines.get(data.index)
        if (current) current.replaceWith(node)
        else this.output.div.append(node)
        this.lines.set(data.index, node)
      }
    }
    if (place) place(frame)
    else output.div.before(frame)
  }

  execute(code, output, options) {
    this.output = output
    this.lines.clear()
    if (
      !this.preview &&
      this.frame.parentNode !== output.div.parentNode &&
      output.div.parentNode.moveBefore
    ) {
      output.div.parentNode.moveBefore(this.frame, output.div)
    }
    this.port.postMessage({ id: ++this.id, code, ...options })
  }

  destroy() {
    this.stopTimer()
    this.port.close()
    this.frame.remove()
  }
}

// Reconstruct only text and the small set of formatting nodes used by the
// console. Never accept event handlers, attributes, URLs or markup from it.
const tags = new Set(['PRE', 'SPAN', 'DIV', 'TABLE', 'TR', 'TD'])
function renderLine(line, expand, depth = 0) {
  if (typeof line === 'string') return document.createTextNode(line)
  if (depth > 64 || !tags.has(line?.tag) || !Array.isArray(line.children)) return null
  const expandable = line.tag === 'SPAN' && Number.isSafeInteger(line.action)
  const node = document.createElement(expandable ? 'button' : line.tag)
  if (typeof line.style === 'string' && /^sandbox-output-[a-z-]+$/.test(line.style))
    node.className = line.style
  if (expandable) {
    node.type = 'button'
    node.setAttribute('aria-label', 'Mostrar más detalles')
    node.addEventListener('click', () => expand(line.action), { once: true })
  }
  for (const child of line.children) {
    const item = renderLine(child, expand, depth + 1)
    if (item) node.append(item)
  }
  return node
}
