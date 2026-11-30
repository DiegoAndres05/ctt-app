# COM-01 · Crear y emitir una cotización

**Categoría:** Gestión comercial  
**Rol:** Agente, Operador o Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

Con la pre-reserva totalmente verificada ya puedes preparar la propuesta. Los importes los calcula el sistema con las tarifas vigentes; tú decides los ajustes, los textos y cuándo emitirla.

## Objetivo

Vas a crear el borrador, revisar el desglose, aplicar un descuento, completar los textos y emitir la cotización.

## Paso 1 — Nueva cotización

En Cotizaciones, pulsa Nueva cotización. Solo aparecen las pre-reservas listas para cotizar.

- `click` {"role":"link","name":"Nueva cotización"}
- `waitFor` {"role":"heading","name":"Nueva cotización","level":1}

## Paso 2 — Elegir la pre-reserva

Elige la pre-reserva y pulsa Crear borrador.

- `select` {"role":"combobox","name":"Pre-reserva cotizable *"}
- `click` {"role":"button","name":"Crear borrador"}
- `waitForUrl` "^/sales/quotations/[0-9a-f-]{36}$"
- `waitFor` {"role":"button","name":"Emitir cotización"}

## Paso 3 — Revisar el desglose

El borrador muestra el desglose: precio unitario, base, impuestos y total por servicio. Estos importes salen de las tarifas y no se editan a mano.

- `highlight` {"css":"main table"}

## Paso 4 — Aplicar un descuento

Para un descuento, escribe una etiqueta, elige porcentaje o monto fijo y el valor. Un agente puede ajustar hasta un quince por ciento acumulado.

- `scrollTo` {"role":"heading","name":"Nuevo ajuste","level":3}
- `type` {"role":"textbox","name":"Etiqueta *"}
- `type` {"role":"spinbutton","name":"Valor *"}
- `click` {"role":"button","name":"Agregar ajuste"}
- `assertText` {"css":"main"}

## Paso 5 — Textos de la propuesta

Completa qué incluye y qué no incluye el servicio. Las notas internas solo las ve el equipo. Guarda los textos.

- `scrollTo` {"role":"heading","name":"Textos de la propuesta","level":2}
- `type` {"role":"textbox","name":"Inclusiones"}
- `type` {"role":"textbox","name":"Exclusiones"}
- `click` {"role":"button","name":"Guardar textos"}

## Paso 6 — Condiciones y vigencia

Las condiciones vienen de la plantilla de tu agencia. Si dejas la vigencia vacía, la propuesta vale cuarenta y ocho horas.

- `scrollTo` {"role":"heading","name":"Condiciones y vigencia","level":2}
- `highlight` {"role":"textbox","name":"Condiciones de la propuesta *"}
- `highlight` {"role":"textbox","name":"Vigencia"}

## Paso 7 — Emitir

Cuando todo esté listo, pulsa Emitir cotización. Se guardan las condiciones y se genera el enlace para el cliente.

- `scrollTop` ""
- `click` {"role":"button","name":"Emitir cotización"}
- `waitFor` {"role":"textbox","name":"Enlace de la propuesta"}

## Paso 8 — Entregar al cliente

El enlace se muestra una sola vez. Cópialo, o copia el mensaje listo para WhatsApp con la referencia, el itinerario y el total.

- `highlight` {"role":"button","name":"Copiar mensaje de WhatsApp"}
- `click` {"role":"button","name":"Cerrar sin copiar"}

## Paso 9 — Resultado

La cotización ya tiene su referencia COT y está Emitida, con su fecha de vigencia. Ahora queda esperar la respuesta del cliente.

- `assertText` {"css":"main h1"}
- `assertText` {"css":"main"}
- `highlight` {"css":"main h1"}

## Resumen

Recuerda: solo se cotizan pre-reservas totalmente verificadas, los importes los calcula el sistema, un agente ajusta hasta un quince por ciento y el enlace de la propuesta se muestra una sola vez.

## outro

En el siguiente tutorial registrarás la respuesta del cliente. Gracias por tu atención.
