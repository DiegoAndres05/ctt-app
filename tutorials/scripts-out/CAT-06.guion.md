# CAT-06 · Blog: escribir, traducir y publicar un artículo

**Categoría:** Configuración  
**Rol:** Operador o Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

El blog te ayuda a atraer viajeros con contenido útil. Cada artículo se publica en español y en inglés; el panel puede traducir automáticamente el borrador, y tú lo revisas antes de publicarlo.

## Objetivo

Vas a crear un artículo, redactarlo en español, subir su portada, traducirlo al inglés y publicarlo.

## Paso 1 — Nuevo artículo

En Blog, pulsa Nuevo artículo. Primero define el slug, que forma la dirección del artículo en el sitio.

- `click` {"role":"link","name":"Nuevo artículo"}
- `waitFor` {"role":"heading","name":"Nuevo artículo","level":1}
- `type` {"role":"textbox","name":"Slug *"}

## Paso 2 — Texto en español

Escribe el título, un resumen breve y el texto alternativo de la portada, que describe la imagen para quien no puede verla.

- `type` {"role":"textbox","name":"Título *"}
- `type` {"role":"textbox","name":"Resumen *"}
- `type` {"role":"textbox","name":"Texto alternativo de la portada *"}

## Paso 3 — Contenido

Escribe el contenido por bloques: párrafos, subtítulos, listas, citas o imágenes. La vista previa de la derecha se actualiza al instante.

- `type` {"role":"textbox","name":"Texto del párrafo"}
- `highlight` {"role":"complementary"}

## Paso 4 — Guardar y portada

Guarda el borrador. Con el artículo guardado ya puedes subir la imagen de portada.

- `click` {"role":"button","name":"Guardar borrador"}
- `waitForUrl` "^/cms/blog/[0-9a-f-]{36}$"
- `wait` 1200
- `scrollTo` {"role":"heading","name":"Portada","level":3}
- `upload` 3000
- `highlight` {"role":"heading","name":"Portada","level":3}

## Paso 5 — Traducir al inglés

Cambia al idioma Inglés y pulsa Traducir desde Español. El texto se traduce en un servidor de la propia agencia, sin servicios externos, y queda como cambio sin guardar para que lo revises.

- `click` {"role":"button","name":"Inglés (obligatorio para publicar)"}
- `click` {"role":"button","name":"Traducir desde Español"}
- `waitFor` {"role":"textbox","name":"Título *"}
- `assertValue` {"role":"textbox","name":"Título *"}
- `highlight` {"role":"textbox","name":"Título *"}

## Paso 6 — Revisar y guardar

Corrige lo que haga falta en la versión en inglés y guarda el borrador.

- `highlight` {"role":"textbox","name":"Resumen *"}
- `click` {"role":"button","name":"Guardar borrador"}
- `wait` 1500

## Paso 7 — Publicar

Con los dos idiomas completos y la portada, pulsa Publicar. El artículo pasa a estar visible en el sitio público.

- `click` {"role":"button","name":"Publicar"}
- `wait` 2000
- `assertText` {"css":"body"}
- `highlight` {"css":"main h1"}

## Resumen

En resumen: define el slug, redacta en español, guarda para subir la portada, traduce y revisa el inglés, y publica cuando ambos idiomas estén completos.

## outro

Gracias por tu atención.
