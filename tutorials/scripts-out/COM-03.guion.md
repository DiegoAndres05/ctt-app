# COM-03 · La propuesta pública: lo que ve tu viajero

**Categoría:** Gestión comercial  
**Rol:** Agentes (para explicar al viajero)  
**Voz:** Paulina (macOS, local)

## Introducción

Cuando emites una cotización, el viajero recibe un enlace privado a su propuesta. Conocer esa página te ayuda a explicarle cómo revisarla y cómo aceptarla.

## Objetivo

Recorreremos la propuesta tal como la ve el viajero y haremos la aceptación en línea.

## Paso 1 — La propuesta

Así se ve la propuesta: la referencia de la cotización, la versión vigente y el número de viajeros.

- `highlight` {"css":"main h1"}

## Paso 2 — Itinerario

El itinerario lista cada servicio con sus fechas, la cantidad y el precio.

- `highlight` {"role":"table"}

## Paso 3 — Desglose y condiciones

Debajo están el desglose con el total y las condiciones con la fecha de vigencia. Después de esa fecha la propuesta vence.

- `scrollTo` {"role":"heading","name":"Desglose","level":2}
- `highlight` {"role":"heading","name":"Condiciones y vigencia","level":2}

## Paso 4 — Responder

Al final, el viajero puede aceptar la propuesta o indicar que requiere modificaciones.

- `scrollTo` {"role":"heading","name":"Respuesta","level":2}
- `highlight` {"role":"button","name":"Aceptar propuesta"}
- `highlight` {"role":"button","name":"Requiere modificaciones"}

## Paso 5 — Aceptar

Para aceptar, pulsa Aceptar propuesta. La página muestra el total y pide confirmar.

- `click` {"role":"button","name":"Aceptar propuesta"}
- `highlight` {"role":"button","name":"Confirmar aceptación"}

## Paso 6 — Confirmar

Al confirmar, el sistema revalida la propuesta y registra la aceptación. En el panel, la cotización pasa a Aceptada y ya se puede confirmar la reserva.

- `click` {"role":"button","name":"Confirmar aceptación"}
- `waitFor` {"text":"Propuesta aceptada","exact":false}
- `assertText` {"css":"main"}
- `scrollTop` ""
- `highlight` {"text":"Propuesta aceptada","exact":false}

## Resumen

En resumen: el viajero abre su propuesta sin cuenta, revisa itinerario, total y condiciones, y la acepta antes de que venza. Tú verás la aceptación en el panel.

## outro

En el siguiente tutorial confirmarás la reserva con el abono del cliente. Gracias por tu atención.
