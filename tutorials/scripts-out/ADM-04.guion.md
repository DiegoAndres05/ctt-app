# ADM-04 · Condiciones de cotización de la agencia

**Categoría:** Administración  
**Rol:** Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

Las condiciones comerciales, como la vigencia, las formas de pago o la política de cancelación, deben ser las mismas en todas las propuestas. Por eso la agencia tiene una plantilla que se copia en cada cotización nueva.

## Objetivo

Verás dónde se edita la plantilla, qué incluir, cómo guardarla y a qué cotizaciones se aplica.

## Paso 1 — Abrir la plantilla

En Configuración, abre Condiciones de cotización.

- `ensureVisible` {"role":"link","name":"Condiciones de cotización","within":"nav"}
- `click` {"role":"link","name":"Condiciones de cotización","within":"nav"}
- `waitFor` {"role":"heading","name":"Condiciones de cotización","level":1}
- `highlight` {"css":"main p","nth":0}

## Paso 2 — Redactar las condiciones

Escribe las condiciones por defecto: vigencia, formas de pago, políticas de cancelación y lo que el cliente debe aceptar.

- `type` {"role":"textbox","name":"Condiciones por defecto *"}

## Paso 3 — Guardar

Pulsa Guardar plantilla. A partir de ahora, cada cotización nueva empezará con este texto.

- `click` {"role":"button","name":"Guardar plantilla"}
- `wait` 1200
- `reload` ""
- `assertValue` {"role":"textbox","name":"Condiciones por defecto *"}
- `highlight` {"role":"textbox","name":"Condiciones por defecto *"}

## Resumen

En resumen: el administrador mantiene la plantilla, que debe incluir vigencia, pagos y cancelación; se aplica a las cotizaciones nuevas y las emitidas conservan su texto original.

## outro

Gracias por tu atención.
