const chapters = [
  ['Introducción a la programación', 'Descubre qué significa programar y cómo se transforma una idea en instrucciones. Conoce la estructura del libro y cómo practicar con sus ejemplos.'],
  ['Valores y tipos en JavaScript', 'Distingue números, cadenas, booleanos y valores vacíos en JavaScript. Prueba los operadores y comprueba cuándo ocurre una conversión automática.'],
  ['Estructura de un programa', 'Combina expresiones, variables, condiciones y bucles en JavaScript. Practica el flujo de control con un triángulo, FizzBuzz y un tablero.'],
  ['Funciones en JavaScript', 'Define funciones con parámetros y valores de retorno. Explora el alcance de las variables, los cierres y la recursión con ejemplos en JavaScript.'],
  ['Objetos y arrays en JavaScript', 'Organiza datos en objetos y arrays. Usa un diario de actividades para buscar correlaciones y descubre cómo funcionan las referencias en JavaScript.'],
  ['Funciones de orden superior', 'Aprende a pasar funciones como argumentos y a devolverlas como resultado. Usa map, filter y reduce para analizar conjuntos de datos en JavaScript.'],
  ['Clases y prototipos en JavaScript', 'Explora métodos, prototipos y clases en JavaScript. Implementa una interfaz de iteración y descubre cómo compartir comportamiento entre objetos.'],
  ['Un robot de reparto en JavaScript', 'Programa un robot que reparte paquetes en un pueblo. Representa las carreteras con un grafo y compara estrategias para encontrar rutas más cortas.'],
  ['Errores y depuración en JavaScript', 'Localiza errores en un programa con pruebas y herramientas de depuración. Practica el manejo de excepciones con try, catch y finally en JavaScript.'],
  ['Expresiones regulares en JavaScript', 'Crea patrones de búsqueda con grupos, repeticiones y alternativas. Extrae datos, valida cadenas y sustituye texto con expresiones regulares.'],
  ['Módulos de JavaScript', 'Divide un programa en módulos con interfaces pequeñas. Compara los módulos de JavaScript y CommonJS y aprende a gestionar sus dependencias.'],
  ['Programación asíncrona', 'Sigue el recorrido de una operación asíncrona en JavaScript. Combina promesas, async y await y aprende a propagar los errores entre tareas.'],
  ['Crear un lenguaje de programación', 'Construye Egg, un pequeño lenguaje interpretado en JavaScript. Analiza expresiones, evalúa programas y añade variables y funciones al intérprete.'],
  ['JavaScript en el navegador', 'Descubre cómo se comunican navegador y servidor. Recorre la estructura de una página HTML e incorpora JavaScript mediante etiquetas script.'],
  ['El DOM en JavaScript', 'Recorre el árbol de un documento HTML con JavaScript. Selecciona elementos del DOM, cambia atributos y estilos y crea nuevos nodos desde el código.'],
  ['Manejo de eventos en JavaScript', 'Responde a clics, teclas y movimientos del puntero con addEventListener. Aprende cómo se propagan los eventos y cómo cancelar la acción por defecto.'],
  ['Juego de plataformas en JavaScript', 'Construye un juego de plataformas con JavaScript. Diseña los niveles, procesa el movimiento del jugador y detecta colisiones en cada fotograma.'],
  ['Dibujar con canvas en JavaScript', 'Dibuja líneas, curvas, texto e imágenes en un canvas de HTML. Combina transformaciones y animación para representar un juego con JavaScript.'],
  ['HTTP y formularios en JavaScript', 'Envía peticiones HTTP con fetch y procesa sus respuestas. Lee campos de formularios, maneja archivos y guarda información localmente en el navegador.'],
  ['Un editor de píxeles en JavaScript', 'Crea un editor de píxeles con herramientas de dibujo y relleno. Implementa un historial para deshacer cambios y guarda el resultado como imagen.'],
  ['Node.js y servidores HTTP', 'Ejecuta JavaScript fuera del navegador con Node.js. Lee y escribe archivos, trabaja con flujos de datos y crea un servidor HTTP paso a paso.'],
  ['Una web para compartir habilidades', 'Conecta un cliente web con un servidor de Node.js. Publica propuestas de charlas, añade comentarios y sincroniza los cambios entre visitantes.']
]

export function chapterSeo(number, file) {
  const [name, description] = chapters[number]
  const home = 'https://www.eloquentjavascript.es/'
  const url = home + file + '.html'
  const book = { '@type': 'Book', '@id': home + '#book', name: 'Eloquent JavaScript', url: home }
  const graph = [
    { '@type': 'Chapter', name, description, url, position: number + 1, inLanguage: 'es', isPartOf: book },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: book.name, item: home },
      { '@type': 'ListItem', position: 2, name, item: url }
    ] }
  ]
  return { title: name + ' | Eloquent JavaScript', description, json: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }) }
}
