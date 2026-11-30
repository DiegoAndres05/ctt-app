# ERR-01 · Errores frecuentes y cómo resolverlos

**Categoría:** Resolución de errores frecuentes  
**Rol:** Cualquier colaborador  
**Voz:** Paulina (macOS, local)

## Introducción

Cuando el panel no te deja avanzar, casi siempre es por una de tres razones: falta un dato, falta un paso previo o tu rol no permite esa acción. Veamos los casos más frecuentes y cómo resolverlos.

## Objetivo

Recorreremos cinco situaciones reales: campos obligatorios, cambios sin guardar, acceso sin permiso, cotización no elegible y confirmación sin referencia de pago.

## Paso 1 — Campos obligatorios

Si guardas un formulario incompleto, cada sección marca en rojo lo que falta. Completa esos campos y vuelve a guardar.

- `scrollTo` {"role":"button","name":"Guardar solicitud"}
- `click` {"role":"button","name":"Guardar solicitud"}
- `scrollTo` {"role":"heading","name":"Cliente","level":2}
- `highlight` {"css":"main .field-error","nth":0}

## Paso 2 — Cambios sin guardar

Si escribiste algo y sales de la pantalla, el panel te pregunta antes de descartar. Elige Seguir editando para no perder tu trabajo.

- `type` {"label":"Nombre","exact":true}
- `click` {"role":"link","name":"Dashboard","within":"nav"}
- `waitFor` {"role":"dialog","name":"¿Salir sin guardar?"}
- `highlight` {"role":"dialog","name":"¿Salir sin guardar?"}
- `click` {"role":"button","name":"Salir sin guardar"}

## Paso 3 — Sin permiso

Si abres una sección que tu rol no permite, por ejemplo Usuarios siendo agente, el panel te devuelve al Dashboard. Pide a un administrador el rol adecuado si lo necesitas.

- `goto` ""
- `waitForUrl` "^/dashboard"
- `assertUrl` "^/dashboard"
- `highlight` {"css":"main h1"}

## Paso 4 — Cotización no elegible

Si una pre-reserva todavía no está totalmente verificada, no aparece para cotizar. En su detalle verás el motivo. Espera a que operación verifique la disponibilidad.

- `goto` ""
- `scrollTo` {"role":"heading","name":"Cotizaciones","level":2}
- `highlight` {"text":"No elegible para cotizar","exact":false}

## Paso 5 — Pago sin referencia

Al confirmar una reserva sin la referencia de la transferencia, el panel responde Revisa los datos ingresados. Escribe la referencia, revisa que cada pasajero tenga documento y vuelve a confirmar.

- `goto` ""
- `click` {"role":"link","name":"Confirmar reserva"}
- `waitFor` {"role":"spinbutton","name":"Monto del depósito (COP) *"}
- `fill` {"inGroup":"Pasajero 1","role":"textbox","name":"Nombre"}
- `fill` {"inGroup":"Pasajero 1","role":"textbox","name":"Apellido"}
- `fill` {"inGroup":"Pasajero 1","role":"textbox","name":"Número"}
- `fill` {"inGroup":"Pasajero 2","role":"textbox","name":"Nombre"}
- `fill` {"inGroup":"Pasajero 2","role":"textbox","name":"Apellido"}
- `fill` {"inGroup":"Pasajero 2","role":"textbox","name":"Número"}
- `click` {"role":"button","name":"Confirmar reserva"}
- `waitFor` {"text":"Revisa los datos ingresados","exact":false}
- `highlight` {"text":"Revisa los datos ingresados","exact":false}

## Paso 6 — Corregir y confirmar

El formulario se cierra tras el error, así que vuelve a abrir la confirmación, completa los pasajeros, agrega la referencia y confirma. Ahora la reserva se crea sin problema.

- `goto` ""
- `click` {"role":"link","name":"Confirmar reserva"}
- `waitFor` {"role":"spinbutton","name":"Monto del depósito (COP) *"}
- `fill` {"inGroup":"Pasajero 1","role":"textbox","name":"Nombre"}
- `fill` {"inGroup":"Pasajero 1","role":"textbox","name":"Apellido"}
- `fill` {"inGroup":"Pasajero 1","role":"textbox","name":"Número"}
- `fill` {"inGroup":"Pasajero 2","role":"textbox","name":"Nombre"}
- `fill` {"inGroup":"Pasajero 2","role":"textbox","name":"Apellido"}
- `fill` {"inGroup":"Pasajero 2","role":"textbox","name":"Número"}
- `type` {"role":"textbox","name":"Referencia de transferencia"}
- `click` {"role":"button","name":"Confirmar reserva"}
- `waitFor` {"text":"confirmada. El voucher se muestra una sola vez.","exact":false}
- `highlight` {"text":"confirmada. El voucher se muestra una sola vez.","exact":false}

## Resumen

En resumen: los avisos en rojo señalan datos faltantes, guarda antes de salir, si vuelves al Dashboard es por permisos, solo se cotiza lo verificado y una reserva necesita la referencia de pago y los documentos completos.

## outro

Con esto completas la academia. Gracias por tu atención.
