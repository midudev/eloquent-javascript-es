// Check the book's examples against their expected output. Run trusted
// sources only. A timeout protects the test suite from accidental loops.
import {runInContext, runInNewContext} from "node:vm"

import * as PJSON from "./pseudo_json.mjs"
import varify from "./varify.mjs"
import * as fs from "fs"
import * as acorn from "acorn"

function fail(...args) {
  process.exitCode = 1
  console.error(...args)
}

// Share the parser and jsdom imports. Each chapter gets its own console,
// sandboxes and VM contexts.
const chapters = process.argv.slice(2)
if (!chapters.length) throw new Error("Expected at least one chapter")
for (const file of chapters) {
  console.log("Testing " + file.replace(/\.md$/, "") + ":")
  await testChapter(file)
  if (process.exitCode) break
}

async function testChapter(file) {
  let chapNum = Number(file.match(/^\d*/)[0])
  // The module, networking and server examples are parsed here and run separately.
  const doRun = ![10, 11, 20, 21].includes(chapNum)
  let input = fs.readFileSync(file, "utf8")

  let baseCode = "let alert = function() {}, prompt = function() { return 'x' }, confirm = function() { return true }; window = this; requestAnimationFrame = setTimeout = clearTimeout = setInterval = clearInterval = Math.min; let localStorage = {setItem: function(a, b) { this[a] = b;}, getItem: function(a) { return this[a] || null }, removeItem: function(a) { delete this[a] }};\n"

  let chapterCode = ""
  let meta = /\{\{meta (.*?)\}\}\n/.exec(input)
  let include = /\bload_files: (\[[^\]]+\])/.exec(meta ? meta[1] : "")
  if (include) JSON.parse(include[1]).forEach(function(fileName) {
    if (fileName == "code/chapter/" + file.replace(/md/, "js")) {
      chapterCode = fs.readFileSync("html/" + fileName, "utf8")
      return
    }
    let text = fs.readFileSync("html/" + fileName)
    if (!/\/\/ test: no/.test(text))
      baseCode += text
  })

  function wrapTestOutput(snippet, config) {
    let output = "", m, re = /\/\/ → (.*\n)((?:\/\/   .*\n)*)/g
    while ((m = re.exec(snippet))) {
      output += m[1]
      if (m[2]) output += m[2].replace(/\/\/   /g, "")
    }
    return "console.clear();\n" + snippet + "console.verify(" + JSON.stringify(output) + ", " + JSON.stringify(config) + ");\n"
  }

  function wrapForError(snippet, message) {
    return "try { (function() {\n" + snippet + "})();\n" +
      "console.missingErr()\n} catch (_e) { console.compareErr(_e, " +
      JSON.stringify(message) + ") }\n"
  }

  let line = 1, offset = 0
  function pos(index) {
    while (offset < index) if (input[offset++] == "\n") line++
    // The match starts on the newline just before the code fence.
    return "line " + (line + 1)
  }

  let sandboxes = Object.create(null), anonId = 0

  let re = /\n```(.*)\n([^]*?\n)```/g, m
  while ((m = re.exec(input))) {
    let [_, params, snippet] = m
    params = /\S/.test(params) ? PJSON.parse(params) : {}
    let config = params.test || "", type = params.lang || "javascript"
    let sandboxId = params.sandbox || (type == "javascript" ? "null" : "box" + (++anonId))
    let where = pos(m.index)

    if (type != "javascript" && type != "html") continue

    let sandbox = sandboxes[sandboxId]
    if (!sandbox)
      sandbox = sandboxes[sandboxId] = {code: ""}

    if (/\bnever\b/.test(config)) continue
    let stripped
    if (type == "html") {
      stripped = stripHTML(snippet)
      snippet = stripped.javascript
    }
    let onSemi = chapNum == 1 || /\bnosemi/.test(config) ? null : () => { throw new Error("Missing semicolon") }
    try {
      acorn.parse(snippet, {onInsertedSemicolon: onSemi,
                            sourceType: "module",
                            ecmaVersion: 2022})
    } catch(e) {
      fail("parse error at " + where + ": " + e.toString())
    }
    snippet = varify(snippet)
    if (/\bno\b/.test(config)) continue
    if ((m = config.match(/\berror "([^"]+)"/))) snippet = wrapForError(snippet, m[1])
    else if (/\/\/ →/.test(snippet)) snippet = wrapTestOutput(snippet, config)
    if (/\bwrap\b/.test(config)) snippet = "(function(){\n" + snippet + "}());\n"

    if (type == "html") {
      if (sandbox.html) fail("Double HTML for box " + sandboxId)
      sandbox.html = stripped.html
      sandbox.code = stripped.included + "console.pos = " + JSON.stringify(where) + ";\n" + snippet + sandbox.code
    } else {
      sandbox.code += "console.pos = " + JSON.stringify(where) + ";\n"
      sandbox.code += snippet
    }
  }

  function stripHTML(code) {
    let included = "", script = ""
    code = code.replace(/<script\b[^>]*?(?:\bsrc\s*=\s*('[^']+'|"[^"]+"|[^\s>]+)[^>]*)?>([\s\S]*?)<\/script>/g, function(m, src, content) {
      if (!src) {
        script += content + "\n"
      } else if (doRun) {
        if (/["']/.test(src.charAt(0))) src = src.slice(1, src.length - 1)
        included += fs.readFileSync("html/" + src, "utf8")
      }
      return ""
    })
    return {html: code, included: included, javascript: script}
  }

  function represent(val) {
    if (typeof val == "boolean") return String(val)
    if (typeof val == "number") return String(val)
    if (typeof val == "string") return JSON.stringify(val)
    if (val == null) return String(val)
    if (Array.isArray(val)) return representArray(val)
    else return representObj(val)
  }

  function representArray(val) {
    let out = "["
    for (let i = 0; i < val.length; ++i) {
      if (i) out += ", "
      out += represent(val[i])
      if (out.length > 80) return out
    }
    return out + "]"
  }

  function representObj(val) {
    let string = typeof val.toString == "function" ? val.toString() : "[object Object]", m
    if (/^\[object .*\]$/.test(string))
      return representSimpleObj(val)
    if (val.call && (m = string.match(/^\s*(function[^(]*\([^)]*\))/)))
      return m[1] + "{…}"
    return string
  }

  function constructorName(obj) {
    if (!obj.constructor) return null
    let m = String(obj.constructor).match(/^function\s*([^\s(]+)/)
    if (m && m[1] != "Object") return m[1]
  }

  function hop(obj, prop) {
    return Object.prototype.hasOwnProperty.call(obj, prop)
  }

  function representSimpleObj(val) {
    let out = "{", name = constructorName(val)
    if (name) out = name + " " + out
    let first = true
    for (let prop in val) if (hop(val, prop)) {
      if (out.length > 80) return out
      if (first) first = false
      else out += ", "
      out += prop + ": " + represent(val[prop])
    }
    return out + "}"
  }

  function compareClipped(a, b) {
    a = a.split("\n")
    b = b.split("\n")
    if (a.length != b.length) return false
    for (let i = 0; i < a.length; ++i) {
      let len = Math.max(0, a[i].length - 1)
      if (a[i].slice(0, len) != b[i].slice(0, len)) return false
    }
    return true
  }

  function compareJoined(a, b) {
    return a.replace(/\n\s*/g, " ").trim() == b.replace(/\n\s*/g, " ").trim()
  }

  let accum = "", _console = {
    clear: function() { accum = "" },
    log: function() {
      for (let i = 0; i < arguments.length; i++) {
        if (i) accum += " "
        if (typeof arguments[i] == "string")
          accum += arguments[i]
        else
          accum += represent(arguments[i])
      }
      accum += "\n"
    },
    verify: function(string, config) {
      let clip = string.indexOf("…"), ok = false
      accum = accum.replace(/\(Central European Standard Time\)/g, "(CET)")
      if (/\btrailing\b/.test(config)) accum = accum.replace(/\s+(\n|$)/g, "$1")
      if (/\btrim\b/.test(config)) { accum = accum.trim(); string = string.trim() }
      if (/\bnonumbers\b/.test(config)) { accum = accum.replace(/\d/g, ""); string = string.replace(/\d/g, "") }
      if (/\bclip\b/.test(config)) ok = compareClipped(string, accum)
      else if (/\bjoin\b/.test(config)) ok = compareJoined(string, accum)
      else if (clip > -1) ok = string.slice(0, clip) == accum.slice(0, clip)
      else ok = string == accum
      if (!ok)
        fail("mismatch at " + this.pos + ". got:\n" + accum + "\nexpected:\n" + string)
    },
    missingErr: function() {
      fail("expected error not raised at " + this.pos)
    },
    compareErr: function(err, string) {
      if (err.toString() != string)
        fail("wrong error raised at " + this.pos + ": " + err.toString())
    },
    pos: null
  }

  function report(err) {
    let msg = err.toString()
    if (msg.startsWith('[object') && err.message) msg = err.message
    fail("error raised (" + _console.pos + "): " + msg, err.stack)
  }

  if (doRun) {
    const {JSDOM} = chapNum >= 13 ? await import("jsdom") : {}
    for (const [name, sandbox] of Object.entries(sandboxes)) {
      const options = {filename: file + "#" + name, timeout: 2000}
      let dom
      try {
        if (chapNum < 13) {
          runInNewContext(baseCode + sandbox.code, {console: _console, module: {}}, options)
          continue
        }
        // jsdom has no layout or Canvas renderer. Check these examples in a browser.
        if (/\b(?:offsetWidth|clientHeight|getContext|startPixelEditor|CanvasDisplay)\b/.test(sandbox.code)) continue
        dom = new JSDOM(sandbox.html || "<!doctype html><body></body>", {
          url: "https://www.eloquentjavascript.es/" + options.filename,
          runScripts: "outside-only"
        })
        dom.window.console = _console
        const code = baseCode + (sandbox.html ? chapterCode : "") + sandbox.code
        runInContext(code, dom.getInternalVMContext(), options)
      } catch (e) {
        report(e)
      } finally {
        dom?.window.close()
      }
    }
  }
}
