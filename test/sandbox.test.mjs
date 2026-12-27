import { expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { Sandbox } from '../src/client/frame.mjs'
import { home } from '../src/seo.mjs'

test('el editor aísla los ejemplos y solo muestra texto y formato de consola', () => {
  const { window } = new JSDOM('<div id="output"></div>', { url: home + 'code/' })
  const previous = globalThis.document
  globalThis.document = window.document
  const output = new Sandbox.Output(document.getElementById('output'))
  const box = Sandbox.create({ output })
  try {
    expect(box.frame.src).toBe(home + 'empty.html')
    const permissions = box.frame.getAttribute('sandbox').split(' ')
    expect(permissions).toContain('allow-scripts')
    expect(permissions).not.toContain('allow-same-origin')
    expect(permissions).not.toContain('allow-top-navigation')
    expect(box.frame.tabIndex).toBe(-1)
    box.execute('console.log(42)', output)
    const send = (data) => box.port.onmessage({ data })
    const line = {
      tag: 'PRE',
      style: 'sandbox-output-log',
      children: [
        '<em>texto</em>',
        { tag: 'SPAN', style: 'sandbox-output-number', children: ['42'] },
        { tag: 'A', children: ['otro enlace'] },
      ],
    }
    send({ type: 'line', id: 0, index: 0, line })
    expect(output.div.childElementCount).toBe(0)
    send({ type: 'line', id: 1, index: 0, line })
    expect(output.div.textContent).toBe('<em>texto</em>42')
    expect(output.div.querySelector('span').className).toBe('sandbox-output-number')
    expect(output.div.querySelector('em,a')).toBeNull()
    send({ type: 'resize', height: 2000 })
    expect(box.frame.style.height).toBe('500px')
    send({ type: 'error', message: '<b>error</b>' })
    expect(output.div.lastChild.textContent).toBe('<b>error</b>')
    expect(output.div.querySelector('b')).toBeNull()
  } finally {
    box.destroy()
    window.close()
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
  expect(box.frame.isConnected).toBe(false)
})
