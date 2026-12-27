for (const [file, name, external] of [
  ['index', 'ejs', []],
  ['reader', 'reader', ['./ejs.js']],
  ['sandbox', 'runner', []],
]) {
  const result = await Bun.build({
    entrypoints: [`src/client/${file}.mjs`],
    outdir: 'html',
    naming: name + '.js',
    target: 'browser',
    format: name === 'runner' ? 'iife' : 'esm',
    minify: true,
    external,
  })
  if (!result.success) throw new AggregateError(result.logs, 'Error al compilar ' + name)
}
