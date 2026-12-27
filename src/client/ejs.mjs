import { EditorView, keymap } from "@codemirror/view"
import { Facet } from "@codemirror/state"
import { createState } from "./editor.mjs"
import { Sandbox } from "./frame.mjs"

const modName = /Mac/.test(navigator.platform) ? "Cmd-" : "Ctrl-"
function elt(type, attrs) {
  let firstChild = 1
  let node = document.createElement(type)
  if (attrs && typeof attrs == "object" && attrs.nodeType == null) {
    for (let attr in attrs)
      if (attrs.hasOwnProperty(attr)) {
        let value = attrs[attr]
        if (attr == "css") node.style.cssText = value
        else if (typeof value !== "string") node[attr] = value
        else node.setAttribute(attr, value)
      }
    firstChild = 2
  }
  for (let i = firstChild; i < arguments.length; ++i) {
    let child = arguments[i]
    if (typeof child == "string") child = document.createTextNode(child)
    node.appendChild(child)
  }
  return node
}

const contextFacet = Facet.define({
  combine(vs) {
    return vs[0]
  },
})

const extraKeys = keymap.of([
  {
    key: "ArrowDown",
    run(cm) {
      let { main } = cm.state.selection
      if (!main.empty || main.head < cm.state.doc.length) return false
      document.activeElement.blur()
      return true
    },
  },
  {
    key: "ArrowUp",
    run(cm) {
      let { main } = cm.state.selection
      if (!main.empty || main.head > 0) return false
      document.activeElement.blur()
      return true
    },
  },
  {
    key: "Escape",
    run(cm) {
      cm.contentDOM.blur()
      return true
    },
  },
  {
    key: "Mod-Enter",
    run(cm) {
      runCode(cm)
      return true
    },
  },
  {
    key: "Mod-j",
    run(cm) {
      revertCode(cm)
      return true
    },
  },
  {
    key: "Mod-ArrowDown",
    run(cm) {
      closeCode(cm)
      return true
    },
  },
  {
    key: "Mod-Escape",
    run(cm) {
      resetSandbox(cm.state.facet(contextFacet).sandbox)
      return true
    },
  },
])

let nextID = 0

export function activateCode(node, lang) {
  let scrollPos = pageYOffset,
    rect = node.getBoundingClientRect()
  if (rect.top < 0 && rect.height > 500) scrollPos -= Math.min(-rect.top, rect.height - 500)
  let codeId = node.querySelector("a").id
  let code = node.textContent
  try {
    code = localStorage.getItem(codeId) ?? code
  } catch {
    /* Storage may be disabled. */
  }
  let wrap = node.parentNode.insertBefore(elt("div", { class: "editor-wrap" }), node)
  let pollingScroll = null
  function pollScroll() {
    if (document.activeElement != editor.contentDOM) return
    let rect = editor.dom.getBoundingClientRect()
    if (rect.bottom < 0 || rect.top > innerHeight) editor.contentDOM.blur()
    else pollingScroll = setTimeout(pollScroll, 500)
  }
  let sandbox = node.getAttribute("data-sandbox")
  let context = {
    wrap: wrap,
    orig: node,
    isHTML: lang == "html",
    sandbox,
    meta: node.getAttribute("data-meta"),
  }
  let editorState = createState(code, lang, [
    extraKeys,
    EditorView.domEventHandlers({
      focus: (e, view) => {
        clearTimeout(pollingScroll)
        pollingScroll = setTimeout(pollScroll, 500)
        showEditorControls(view)
      },
      blur: (e, view) => {
        setTimeout(() => {
          if (!view.hasFocus && !wrap.querySelector(".editor-controls:focus-within")) hideEditorControls(view)
        }, 100)
      },
    }),
    EditorView.updateListener.of(
      debounce((update) => {
        if (update.docChanged) {
          try {
            localStorage.setItem(codeId, editor.state.doc.toString())
          } catch {
            /* Keep editing in memory. */
          }
        }
      }, 250),
    ),
    contextFacet.of(context),
  ])
  let editor = new EditorView({ state: editorState, parent: wrap })
  let out = wrap.appendChild(elt("div", { class: "sandbox-output", "aria-live": "polite" }))
  context.output = new Sandbox.Output(out)
  if (lang == "html" && !sandbox) {
    sandbox = context.sandbox = "html" + nextID++
    node.setAttribute("data-sandbox", sandbox)
    sandboxSnippets[sandbox] = node
  }
  node.hidden = true
  // Keep the example in view when the editable version replaces the snippet.
  window.scrollTo(pageXOffset, scrollPos)
  setTimeout(() => window.scrollTo(pageXOffset, scrollPos), 20)
  return editor
}

function runCode(editor) {
  let context = editor.state.facet(contextFacet)
  context.output.clear()
  let val = editor.state.doc.toString()
  getSandbox(context.sandbox, context.isHTML, context.output)
    .then((box) => {
      box.execute(val, context.output, {
        html: context.isHTML,
        focus: context.orig.hasAttribute("data-focus"),
        expression: /\bexpr\b/.test(context.meta),
      })
    })
    .catch((error) => context.output.error(error))
}

function closeCode(editor) {
  let context = editor.state.facet(contextFacet)
  if (context.isHTML && context.sandbox) return
  context.wrap.remove()
  context.orig.hidden = false
  editor.destroy()
}

function revertCode(editor) {
  let context = editor.state.facet(contextFacet)
  editor.dispatch({
    selection: { anchor: 0 },
    changes: { from: 0, to: editor.state.doc.length, insert: context.orig.textContent },
  })
}

function showEditorControls(editor) {
  if (editor.dom.parentNode.querySelector(".editor-controls")) return
  editor.dom.after(
    elt(
      "div",
      {
        class: "editor-controls",
        onfocusout: (e) => {
          if (!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== editor.contentDOM)
            hideEditorControls(editor)
        },
      },
      elt(
        "button",
        {
          onmousedown: (e) => e.preventDefault(),
          onclick: (e) => {
            runCode(editor)
            e.preventDefault()
          },
          title: `Ejecutar código (${modName}Enter)`,
          "aria-label": "Ejecutar código",
        },
        "▶",
      ),
      elt(
        "button",
        {
          onmousedown: (e) => e.preventDefault(),
          onclick: (e) => {
            revertCode(editor)
            e.preventDefault()
          },
          title: `Restaurar código (${modName}j)`,
          "aria-label": "Restaurar código",
        },
        "↶",
      ),
      elt(
        "button",
        {
          onmousedown: (e) => e.preventDefault(),
          onclick: (e) => {
            resetSandbox(editor.state.facet(contextFacet).sandbox)
            e.preventDefault()
          },
          title: `Reiniciar entorno (${modName}Escape)`,
          "aria-label": "Reiniciar entorno",
        },
        "⟳",
      ),
    ),
  )
}

function hideEditorControls(editor) {
  let controls = editor.dom.parentNode?.querySelector(".editor-controls")
  if (controls) controls.remove()
}

let sandboxSnippets = Object.create(null)
{
  let snippets = document.getElementsByClassName("snippet")
  for (let i = 0; i < snippets.length; i++) {
    let snippet = snippets[i]
    if (snippet.getAttribute("data-language") == "html" && snippet.getAttribute("data-sandbox"))
      sandboxSnippets[snippet.getAttribute("data-sandbox")] = snippet
  }
}

let sandboxes = Object.create(null)
async function getSandbox(name, forHTML, output) {
  name = name || "null"
  if (sandboxes[name]?.frame.isConnected && !sandboxes[name].navigated) return sandboxes[name]
  resetSandbox(name)
  const options = { loadFiles: JSON.parse(document.querySelector("article").dataset.files), output }
  if (sandboxSnippets[name]) {
    let snippet = sandboxSnippets[name]
    options.place = (node) => placeFrame(node, snippet)
    if (!forHTML) options.initialHTML = snippet.textContent
  }
  return (sandboxes[name] = Sandbox.create(options))
}

function resetSandbox(name) {
  name = name || "null"
  if (!sandboxes[name]) return
  sandboxes[name].destroy()
  delete sandboxes[name]
}

function placeFrame(frame, snippet) {
  let wrap = snippet.previousSibling,
    bot
  if (!wrap || wrap.className != "editor-wrap") {
    bot = snippet.getBoundingClientRect().bottom
    activateCode(snippet, "html")
    wrap = snippet.previousSibling
  } else {
    bot = wrap.getBoundingClientRect().bottom
  }
  wrap.insertBefore(frame, wrap.childNodes[1])
  if (bot < 50) {
    let newBot = wrap.getBoundingClientRect().bottom
    window.scrollBy(0, newBot - bot)
  }
}

function debounce(fn, delay = 50) {
  let timeout
  return (arg) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => fn(arg), delay)
  }
}
