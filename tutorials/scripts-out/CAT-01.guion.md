# CAT-01 · Crear una experiencia y su tarifa

**Categoría:** Configuración  
**Rol:** Operador o Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

Las experiencias son la base del catálogo: el equipo las usa para cotizar y el sitio público las muestra a los viajeros. Por eso combinan datos operativos internos, contenido en español e inglés y una tarifa vigente.

## Objetivo

Vas a crear una experiencia desde cero, completar su ficha pública en dos idiomas, subir la portada, definir la tarifa y activarla.

## Paso 1 — Nueva experiencia

En el menú CMS Turístico, abre Experiencias y pulsa Nueva experiencia.

- `ensureVisible` {"role":"link","name":"Experiencias","within":"nav"}
- `click` {"role":"link","name":"Experiencias","within":"nav"}
- `waitFor` {"role":"heading","name":"Experiencias","level":1}
- `goto` ""
- `waitFor` {"role":"heading","name":"Nueva experiencia","level":1}

## Paso 2 — Información básica

Escribe el nombre interno y una descripción para el equipo. Esta descripción no se publica.

- `type` {"role":"textbox","name":"Nombre *"}
- `type` {"role":"textbox","name":"Descripción interna"}

## Paso 3 — Detalles operativos

Completa la duración en minutos, la dificultad, el punto de encuentro y la capacidad del grupo.

- `type` {"role":"spinbutton","name":"Duración (minutos)"}
- `select` {"role":"combobox","name":"Dificultad"}
- `type` {"role":"textbox","name":"Punto de encuentro","nth":0}
- `type` {"role":"spinbutton","name":"Capacidad máxima"}
- `check` {"role":"checkbox","name":"Naturaleza"}

## Paso 4 — Contenido público

En Contenido público escribe el nombre y la descripción en español y en inglés. La vista previa de la derecha muestra cómo se verá la tarjeta.

- `scrollTo` {"role":"heading","name":"Contenido público","level":2}
- `type` {"role":"textbox","name":"Nombre (ES) *"}
- `type` {"role":"textbox","name":"Descripción (ES) *"}
- `type` {"role":"textbox","name":"Nombre (EN) *"}
- `type` {"role":"textbox","name":"Descripción (EN) *"}
- `highlight` {"role":"complementary"}

## Paso 5 — Datos para el sitio

Elige la categoría pública, la ubicación y las inclusiones, una por línea, con español e inglés separados por tres barras. Indica también el precio de vitrina.

- `scrollTo` {"role":"heading","name":"Datos de la experiencia","level":3}
- `select` {"role":"combobox","name":"Categoría pública"}
- `type` {"role":"textbox","name":"Ubicación"}
- `type` {"role":"textbox","name":"Inclusiones"}
- `type` {"role":"spinbutton","name":"Precio de vitrina *"}

## Paso 6 — Guardar borrador

Pulsa Guardar borrador. Al guardar se habilitan las secciones de imágenes y precio.

- `click` {"role":"button","name":"Guardar borrador"}
- `waitForUrl` "^/cms/experiences/[0-9a-f-]{36}$"
- `waitFor` {"role":"button","name":"Guardar tarifa"}

## Paso 7 — Portada

Sube la foto de portada en JPEG, PNG o WebP de hasta diez megas. También puedes indicar una referencia externa.

- `scrollTo` {"role":"heading","name":"Imágenes","level":2}
- `upload` 2500
- `highlight` {"role":"heading","name":"Imágenes","level":2}

## Paso 8 — Tarifa

Define la tarifa: esquema, tipo de cobro y monto. Si luego cambias el monto, se crea una versión nueva y la anterior queda en el histórico.

- `scrollTo` {"role":"heading","name":"Definir o versionar tarifa","level":3}
- `select` {"role":"combobox","name":"Tipo de cobro"}
- `type` {"role":"spinbutton","name":"Monto"}
- `click` {"role":"button","name":"Guardar tarifa"}
- `wait` 1500
- `highlight` {"role":"heading","name":"Precios","level":2}

## Paso 9 — Activar

Con una tarifa vigente ya puedes activar el producto: elige Activo y pulsa Actualizar estado. Desde ese momento aparece para cotizar.

- `scrollTo` {"role":"combobox","name":"Estado comercial"}
- `select` {"role":"combobox","name":"Estado comercial"}
- `click` {"role":"button","name":"Actualizar estado"}
- `wait` 1500
- `assertText` {"css":"main"}
- `highlight` {"role":"heading","name":"Publicación","level":2}

## Paso 10 — Publicar en el sitio

Cuando la lista de Publicación está completa, aparece el botón Publicar. Púlsalo para que la ficha se muestre en el sitio público.

- `highlight` {"role":"heading","name":"Publicación","level":2}
- `click` {"role":"button","name":"Publicar"}
- `wait` 1800
- `assertText` {"css":"main"}
- `highlight` {"role":"heading","name":"Publicación","level":2}

## Resumen

En resumen: guarda primero el borrador, completa el contenido en ambos idiomas, define la tarifa antes de activar y usa la lista de publicación para saber qué falta.

## outro

En el siguiente tutorial gestionarás alojamientos. Gracias por tu atención.
