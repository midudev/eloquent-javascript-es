# Eloquent JavaScript en Español

<a href='https://www.eloquentjavascript.es/'>
<img alt="Portada del libro" src="img/cover.jpg" width="250px" />
</a>

Traducción de la cuarta edición de [Eloquent JavaScript](https://eloquentjavascript.net/) al español por [midudev](https://www.twitch.tv/midudev).

[Repositorio original](https://github.com/marijnh/Eloquent-JavaScript)

<ul>
<li><a href="https://pub-97d2f14809854ff1870055724c829992.r2.dev/book.pdf">Descargar PDF del libro</a> (&amp; <a href="https://pub-97d2f14809854ff1870055724c829992.r2.dev/book_mobile.pdf">Descargar versión pequeña para
  móviles</a>)</li>
<li><a href="https://pub-97d2f14809854ff1870055724c829992.r2.dev/book.epub">Descargar archivo EPUB</a>
</li>
<li><a href="https://pub-97d2f14809854ff1870055724c829992.r2.dev/book.mobi">Descargar archivo MOBI
  (Kindle)</a>
</li>
</ul>
  
## ¿Encontraste un error? ¡Colabora!

**¡No edites los archivos HTML! Estos se generan automáticamente a partir de los archivos Markdown.**

1. Haz un fork de este repositorio.
2. Clona el repositorio en tu máquina local.
3. Edita los archivos Markdown con tu editor de texto favorito.

## Generar y comprobar la web

Usa Bun 1.5, Make y Node.js 22.22.2, 24.15 o 26 en adelante para las pruebas de los ejemplos.

```sh
bun install --frozen-lockfile
bun run build
bun run test
bun check
bun lint
bun audit
```

La web estática se genera en `html/`. Sírvela por HTTP desde esa carpeta conservando los enlaces a `code/` e `img/`. Los metadatos están en `src/seo.mjs`, las páginas generales y el sitemap en `src/pages.mjs` y la plantilla de los capítulos en `src/chapter.html`. La compilación web no modifica los libros descargables.

El lector carga el editor cuando se activa un ejemplo. El código de los ejemplos se ejecuta en un iframe aislado con almacenamiento temporal. Las pruebas locales ejecutan el código del repositorio con Node.js, así que revisa las contribuciones de terceros antes de ejecutarlas.

## Atribución

<p>Este libro trata de JavaScript, programación y los maravillosos mundos digitales. Puedes <a href="https://www.eloquentjavascript.es/">leerlo en español</a> o
  comprar la <a href="https://nostarch.com/eloquent-javascript-4th-edition">cuarta edición en papel en inglés</a>.</p>

<p>Escrito por Marijn Haverbeke.</p>

<div style="font-size: 80%">
  <p>Licenciado bajo
    una <a href="https://creativecommons.org/licenses/by-nc/3.0/">Licencia de Atribución-NoComercial de Creative
      Commons</a>. Todo el código en este libro
    puede también considerarse licenciado bajo
    una <a href="https://eloquentjavascript.net/code/LICENSE">licencia MIT</a>.
  </p>

  <p>Ilustraciones de varios artistas: Portada
    por <a href="http://www.pechane.com/">Péchane Sumi-e</a>. Ilustraciones de capítulos por <a href="http://madalinatantareanu.com/">Madalina
      Tantareanu</a>. Arte pixel en los Capítulos 7 y 16 por Antonio Perdomo
    Pastor. Diagramas de expresiones regulares en el Capítulo 9 generados
    con <a href="https://regexper.com">regexper.com</a> por Jeff
    Avallone. Fotografía del pueblo en el Capítulo 11 por Fabrice Creuzot. Concepto de juego para el Capítulo 16
    por <a href="http://lessmilk.com">Thomas
      Palef</a>.</p>
</div>
