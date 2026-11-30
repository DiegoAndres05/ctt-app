# FLU-01 · De la solicitud a la reserva confirmada

**Categoría:** Flujos completos  
**Rol:** Todo el equipo  
**Voz:** Paulina (macOS, local)

## Introducción

En este tutorial seguimos un caso completo: desde que el cliente nos escribe hasta que su reserva queda confirmada. Lo hacemos con una cuenta de administrador para ver todas las etapas; en el día a día, cada rol hace su parte.

## Objetivo

Verás cómo se encadenan las seis etapas, qué habilita cada una y cómo el recorrido del caso te muestra en qué punto está.

## Paso 1 — 1 · Solicitud

Etapa uno: el agente registra la solicitud. El cliente llegó por WhatsApp y quiere un día de playa para dos adultos.

- `click` {"role":"link","name":"Nueva solicitud"}
- `select` {"label":"¿Por dónde llegó?"}
- `type` {"label":"Nombre","exact":true}
- `type` {"label":"Apellido"}
- `fill` {"label":"Teléfono","exact":true}
- `fill` {"label":"Fecha de inicio"}
- `fill` {"label":"Adultos"}
- `select` {"css":"#product-0"}
- `check` {"label":"Informé al cliente sobre el tratamiento de sus datos"}
- `click` {"role":"button","name":"Guardar solicitud"}
- `waitForUrl` "^/sales/requests/[0-9a-f-]{36}$"
- `assertText` {"css":"main h1"}

## Paso 2 — 2 · Pre-reserva

Etapa dos: con el servicio claro, se crea la pre-reserva con su proveedor y el operador que verificará.

- `click` {"role":"link","name":"Crear pre-reserva"}
- `select` {"role":"combobox","name":"Producto *"}
- `fill` {"role":"textbox","name":"Proveedor"}
- `select` {"role":"combobox","name":"Operador asignado"}
- `click` {"role":"button","name":"Crear pre-reserva"}
- `waitForUrl` "^/sales/pre-reservations/[0-9a-f-]{36}$"
- `assertText` {"css":"main h1"}
- `remember` {"css":"main h1"}

## Paso 3 — 3 · Verificación

Etapa tres: operación confirma con el proveedor y registra que el servicio está disponible. La pre-reserva queda totalmente verificada.

- `click` {"role":"link","name":"Ir a verificación"}
- `click` {"inRow":"{{vars.preRef}}","role":"button","name":"Iniciar gestión"}
- `click` {"inRow":"{{vars.preRef}}","role":"button","name":"Registrar resultado"}
- `check` {"role":"radio","name":"Disponible"}
- `fill` {"role":"textbox","name":"Persona de contacto en el proveedor *"}
- `select` {"role":"combobox","name":"Medio de contacto *"}
- `click` {"role":"button","name":"Guardar"}
- `waitFor` {"text":"quedó totalmente verificada","exact":false}

## Paso 4 — 4 · Cotización

Etapa cuatro: el agente crea la cotización con los precios del sistema y la emite. El enlace para el cliente aparece difuminado en el video.

- `goto` ""
- `select` {"role":"combobox","name":"Pre-reserva cotizable *"}
- `click` {"role":"button","name":"Crear borrador"}
- `waitFor` {"role":"button","name":"Emitir cotización"}
- `click` {"role":"button","name":"Emitir cotización"}
- `waitFor` {"role":"button","name":"Cerrar sin copiar"}
- `wait` 1200
- `click` {"role":"button","name":"Cerrar sin copiar"}
- `assertText` {"css":"main h1"}

## Paso 5 — 5 · Aceptación

Etapa cinco: el cliente acepta. Si respondió por WhatsApp, el agente registra la respuesta; si usó el enlace, la aceptación llega sola.

- `click` {"role":"button","name":"Registrar respuesta"}
- `check` {"role":"radio","nameRegex":"^Aceptada"}
- `click` {"inDialog":"Registrar respuesta del cliente","role":"button","name":"Registrar respuesta"}
- `waitFor` {"role":"link","name":"Confirmar reserva"}
- `assertText` {"css":"main"}

## Paso 6 — 6 · Reserva

Etapa seis: con el abono recibido, se confirma la reserva registrando el pago y los pasajeros.

- `click` {"role":"link","name":"Confirmar reserva"}
- `waitFor` {"role":"spinbutton","name":"Monto del depósito (COP) *"}
- `fill` {"role":"spinbutton","name":"Monto del depósito (COP) *"}
- `fill` {"role":"textbox","name":"Referencia de transferencia"}
- `fill` {"inGroup":"Pasajero 1","role":"textbox","name":"Nombre"}
- `fill` {"inGroup":"Pasajero 1","role":"textbox","name":"Apellido"}
- `fill` {"inGroup":"Pasajero 1","role":"textbox","name":"Número"}
- `fill` {"inGroup":"Pasajero 2","role":"textbox","name":"Nombre"}
- `fill` {"inGroup":"Pasajero 2","role":"textbox","name":"Apellido"}
- `fill` {"inGroup":"Pasajero 2","role":"textbox","name":"Número"}
- `click` {"role":"button","name":"Confirmar reserva"}
- `waitFor` {"text":"confirmada. El voucher se muestra una sola vez.","exact":false}
- `click` {"role":"link","name":"Ir al detalle"}
- `assertText` {"css":"main h1"}

## Paso 7 — El caso completo

El recorrido del caso enlaza las seis etapas: solicitud, pre-reserva verificada, cotización aceptada y reserva confirmada. Desde aquí, operación sigue con los proveedores y los pagos.

- `highlight` {"role":"navigation","name":"Recorrido del caso"}

## Resumen

En resumen: solicitud, pre-reserva, verificación, cotización, aceptación y reserva. Cada etapa habilita la siguiente y el recorrido del caso te muestra siempre en qué punto está.

## outro

En el siguiente tutorial verás cómo resolver los errores más frecuentes. Gracias por tu atención.
