# NAV-02 · Tu Dashboard: embudo, tiempos e ingresos

**Categoría:** Navegación general  
**Rol:** Cualquier colaborador  
**Voz:** Paulina (macOS, local)

## Introducción

El Dashboard es la primera pantalla que ves al entrar. En un vistazo te dice cómo va el mes, qué casos necesitan atención y cuánto tarda el equipo en responder.

## Objetivo

Recorreremos cada bloque del Dashboard y cómo saltar desde ahí al detalle.

## Paso 1 — Saludo y accesos

Arriba ves el mes, tu agencia y accesos rápidos para ir a la cola de verificación o registrar una nueva solicitud.

- `highlight` {"css":"main h1"}
- `highlight` {"role":"link","name":"Nueva solicitud"}
- `assertText` {"css":"main h1"}

## Paso 2 — Indicadores

Las tarjetas muestran cuántas solicitudes, verificaciones, cotizaciones emitidas y reservas confirmadas hubo en el mes. Cada tarjeta lleva a su listado.

- `highlight` {"role":"link","nameRegex":"^Solicitudes \\d+"}

## Paso 3 — Embudo

El embudo compara cada etapa con la anterior. Si una etapa cae mucho, ahí está el cuello de botella. Con Detalle abres el reporte completo.

- `scrollTo` {"role":"heading","name":"Embudo","level":2}
- `highlight` {"role":"article","hasText":"Embudo"}

## Paso 4 — Requieren atención

Requieren atención lista los casos que llevan días sin movimiento. Revísalo cada mañana para que ningún cliente quede esperando.

- `scrollTo` {"role":"heading","name":"Requieren atención","level":2}
- `highlight` {"role":"article","hasText":"Requieren atención"}

## Paso 5 — Tiempos e ingresos

Tiempos medios del mes muestra cuánto tardamos en responder, verificar y emitir. Ingresos resume lo reservado en el período.

- `scrollTo` {"role":"heading","name":"Tiempos medios del mes","level":2}
- `highlight` {"role":"article","hasText":"Tiempos medios del mes"}
- `highlight` {"role":"article","hasText":"Ingresos"}

## Paso 6 — Ir al detalle

Desde cualquier bloque puedes ir al detalle. Por ejemplo, Detalle del embudo abre el reporte con filtros y exportación.

- `scrollTo` {"role":"heading","name":"Embudo","level":2}
- `click` {"role":"link","name":"Detalle"}
- `waitFor` {"role":"heading","name":"Embudo comercial","level":1}
- `assertUrl` "^/reports/funnel"

## Resumen

En resumen: empieza el día en el Dashboard, usa el embudo para detectar cuellos de botella, atiende primero lo que requiere atención y entra al detalle cuando lo necesites.

## outro

En el siguiente tutorial registrarás una solicitud de cliente. Gracias por tu atención.
