# CAT-05 · Tu sitio público: categorías, tipos, amenidades y perfil

**Categoría:** Configuración  
**Rol:** Operador o Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

El sitio público muestra tu catálogo a los viajeros en español y en inglés. Desde los ajustes del sitio decides con qué filtros lo recorren, qué tipos de alojamiento y amenidades ofreces y cómo se presenta tu agencia.

## Objetivo

Vas a crear una categoría pública, revisar los tipos y amenidades y completar el perfil público de la agencia.

## Paso 1 — Categorías públicas

En Ajustes del catálogo, abre Categorías públicas. Son los filtros con los que el viajero recorre tu catálogo.

- `ensureVisible` {"role":"link","name":"Ajustes del catálogo","within":"nav"}
- `click` {"role":"link","name":"Ajustes del catálogo","within":"nav"}
- `click` {"role":"link","name":"Categorías públicas"}
- `waitFor` {"role":"heading","name":"Categorías públicas","level":1}
- `highlight` {"css":"main table"}

## Paso 2 — Nueva categoría

Para crear una, escribe el nombre en español y en inglés y un identificador. El identificador va en las direcciones del sitio y no cambia después.

- `scrollTo` {"role":"heading","name":"Nueva categoría","level":2}
- `type` {"role":"textbox","name":"Nombre en español *"}
- `type` {"role":"textbox","name":"Nombre en inglés *"}
- `type` {"role":"textbox","name":"Identificador *"}
- `click` {"role":"button","name":"Crear categoría"}
- `wait` 1200
- `assertText` {"css":"main table"}

## Paso 3 — Tipos y amenidades

En Tipos y amenidades defines los tipos de alojamiento y las amenidades que eligen las fichas, también en dos idiomas.

- `goto` ""
- `waitFor` {"role":"heading","name":"Tipos y amenidades","level":1}
- `highlight` {"css":"main table"}
- `click` {"role":"tab","nameRegex":"^Amenidades"}
- `wait` 900
- `highlight` {"css":"main table"}

## Paso 4 — Perfil público

En Perfil público completa la identidad de la agencia: nombre comercial, color principal y los datos de contacto que verá el viajero. Los campos vacíos no se muestran.

- `goto` ""
- `waitFor` {"role":"heading","name":"Perfil público","level":1}
- `type` {"role":"textbox","name":"Color principal"}
- `type` {"role":"textbox","name":"Correo"}
- `type` {"role":"textbox","name":"WhatsApp"}

## Paso 5 — Idiomas y moneda

Indica los idiomas que ofreces y la moneda en que se presentan los precios. Cambiar la moneda no convierte los montos. Luego pulsa Guardar perfil.

- `scrollTo` {"role":"heading","name":"Idiomas y moneda","level":3}
- `highlight` {"role":"combobox","name":"Moneda de los precios *"}
- `click` {"role":"button","name":"Guardar perfil"}
- `wait` 1500
- `highlight` {"text":"Última edición","exact":false}

## Resumen

En resumen: las categorías públicas son los filtros del sitio, todo se escribe en dos idiomas, los identificadores no cambian y el perfil público muestra solo lo que completes.

## outro

En el siguiente tutorial publicarás un artículo en el blog. Gracias por tu atención.
