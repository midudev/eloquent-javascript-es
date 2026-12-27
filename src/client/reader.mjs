// Keep navigation, help and deep links available without loading CodeMirror.
const editable = 'pre[data-language="javascript"], pre[data-language="html"]'
const article = document.querySelector("article")
const modName = /Mac/.test(navigator.platform) ? "Cmd-" : "Ctrl-"

function showHelp() {
  const popup = document.body.appendChild(document.createElement("dialog"))
  popup.className = "popup"
  popup.setAttribute("aria-label", "Ayuda del editor")
  popup.appendChild(document.createElement("h2")).textContent = "Instrucciones"
  popup.appendChild(document.createElement("p")).textContent =
    "Haz clic en un ejemplo o selecciónalo con el tabulador y pulsa Enter para editarlo. Los ejemplos del capítulo pueden compartir variables. Sus datos se borran al reiniciar el entorno o recargar la página."
  for (let [key, desc] of [
    [modName + "Enter", "Ejecutar código"],
    [modName + "j", "Revertir código"],
    [modName + "↓", "Desactivar editor"],
    [modName + "Escape", "Restablecer entorno"],
  ]) {
    let b = popup.appendChild(document.createElement("div"))
    b.appendChild(document.createElement("kbd")).textContent = key
    b.appendChild(document.createTextNode(": " + desc))
  }
  const close = popup.appendChild(document.createElement("button"))
  close.textContent = "Cerrar"
  close.addEventListener("click", () => popup.close())
  popup.addEventListener("click", (event) => {
    if (event.target !== popup) return
    const rect = popup.getBoundingClientRect()
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      popup.close()
  })
  popup.addEventListener("close", () => popup.remove())
  popup.showModal()
}

for (const button of article.querySelectorAll("button.help")) {
  button.style.display = "inline"
  button.addEventListener("click", showHelp)
}

async function edit(snippet, point) {
  if (snippet.hidden || snippet.hasAttribute("aria-busy")) return
  snippet.setAttribute("aria-busy", "true")
  try {
    const { activateCode } = await import("./ejs.js")
    const editor = activateCode(snippet, snippet.dataset.language)
    editor.focus()
    if (point) {
      const anchor = editor.posAtCoords(point, false)
      if (anchor != null) editor.dispatch({ selection: { anchor } })
    }
  } catch (error) {
    console.error(error)
    const notice = document.createElement("p")
    notice.role = "alert"
    notice.textContent = "No se pudo cargar el editor. Recarga la página para volver a intentarlo."
    snippet.after(notice)
  } finally {
    snippet.removeAttribute("aria-busy")
  }
}

article.addEventListener("click", (event) => {
  const snippet = event.target.closest(editable)
  if (snippet && !event.target.closest("a") && getSelection().isCollapsed)
    edit(snippet, { x: event.clientX, y: event.clientY })
})

document.addEventListener("keydown", (event) => {
  if (
    event.defaultPrevented ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    event.target.isContentEditable ||
    event.target.closest("input, textarea, select, .popup")
  )
    return
  if (event.key === "?") {
    event.preventDefault()
    showHelp()
  } else if (event.key === "Enter" && event.target.matches(editable)) {
    event.preventDefault()
    edit(event.target)
  } else if (
    !event.target.closest("pre, table, .editor-wrap") &&
    !event.shiftKey &&
    ["ArrowRight", "ArrowLeft"].includes(event.key)
  ) {
    const link = article.querySelector(event.key === "ArrowRight" ? "a[rel=next]" : "a[rel=prev]")
    if (link) {
      event.preventDefault()
      link.click()
    }
  }
})

const { hash } = location
if (/^#[phic]_./.test(hash)) {
  const updated = hash.slice(1).replace("_", "-")
  if (document.getElementById(updated)) location.hash = updated
  else location.replace("https://eloquentjavascript.net/3rd_edition" + location.pathname + hash)
}
