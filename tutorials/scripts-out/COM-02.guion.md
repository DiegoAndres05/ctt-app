# COM-02 · Respuestas del cliente y nuevas versiones

**Categoría:** Gestión comercial  
**Rol:** Agente, Operador o Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

Después de enviar la propuesta, el cliente puede aceptarla, rechazarla o pedir cambios. Registrar su respuesta mantiene el caso al día y, si pide cambios, te permite crear una versión nueva sin perder la anterior.

## Objetivo

Vas a registrar que el cliente pidió cambios, crear la versión dos, ajustar sus textos y emitirla.

## Paso 1 — Cotización emitida

Partimos de una cotización emitida, con su vigencia. El cliente nos escribió pidiendo un cambio.

- `highlight` {"css":"main h1"}
- `highlight` {"text":"Vigente hasta","exact":false}

## Paso 2 — Registrar respuesta

Pulsa Registrar respuesta. Puedes marcarla como aceptada, rechazada o que requiere modificaciones. Queda anotado que la registró el equipo y no el cliente.

- `click` {"role":"button","name":"Registrar respuesta"}
- `highlight` {"role":"group","name":"¿Qué respondió el cliente?"}

## Paso 3 — Requiere modificaciones

Elige Requiere modificaciones y confirma. La cotización sigue emitida, pero el sistema te recuerda crear una versión nueva.

- `check` {"role":"radio","nameRegex":"^Requiere modificaciones"}
- `click` {"inDialog":"Registrar respuesta del cliente","role":"button","name":"Registrar respuesta"}
- `waitFor` {"text":"Cree una versión nueva","exact":false}
- `highlight` {"text":"Cree una versión nueva","exact":false}

## Paso 4 — Crear versión nueva

En Más acciones elige Crear nueva versión. La versión actual quedará como superada y la nueva abre como borrador con las tarifas vigentes. El enlace público no cambia.

- `click` {"role":"button","name":"Más acciones"}
- `click` {"role":"button","name":"Crear nueva versión…"}
- `highlight` {"role":"dialog","name":"¿Crear una versión nueva?"}
- `click` {"role":"button","name":"Crear versión"}
- `waitFor` {"role":"button","name":"Emitir cotización"}

## Paso 5 — Atender los cambios

Ya estás en la versión dos. Actualiza lo que pidió el cliente; aquí dejamos claro en las inclusiones el nuevo horario y guardamos los textos.

- `assertText` {"css":"main"}
- `scrollTo` {"role":"heading","name":"Textos de la propuesta","level":2}
- `type` {"role":"textbox","name":"Inclusiones"}
- `click` {"role":"button","name":"Guardar textos"}

## Paso 6 — Emitir la versión 2

Emite la nueva versión. Como el enlace público no cambia, no se muestra uno nuevo: el cliente verá la versión vigente en el mismo enlace que ya tiene.

- `scrollTop` ""
- `click` {"role":"button","name":"Emitir cotización"}
- `waitFor` {"role":"button","name":"Registrar respuesta"}
- `wait` 800

## Paso 7 — Resultado

La versión dos queda emitida y el recorrido del caso lo refleja. Cuando el cliente acepte, registra su respuesta como aceptada para poder confirmar la reserva.

- `assertText` {"css":"main"}
- `assertText` {"css":"main"}
- `highlight` {"role":"navigation","name":"Recorrido del caso"}

## Resumen

Recapitulemos: registra siempre la respuesta; si el cliente pide cambios, crea una versión nueva; la anterior queda superada y el cliente sigue usando el mismo enlace.

## outro

En el siguiente tutorial verás lo que ve tu viajero en la propuesta. Gracias por tu atención.
