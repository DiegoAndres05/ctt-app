# COM-04 · Reportes: embudo, tiempos y productos

**Categoría:** Gestión comercial  
**Rol:** Agente (embudo) · Operador y Administrador (todos)  
**Voz:** Paulina (macOS, local)

## Introducción

Los reportes resumen lo que pasa en el panel: cuántas solicitudes llegan hasta una reserva, cuánto tarda el equipo en cada etapa y qué servicios generan más ingresos.

## Objetivo

Recorrerás los tres reportes, cambiarás el período consultado y descargarás los datos en CSV.

## Paso 1 — Abrir Reportes

En el menú lateral, abre Reportes. El primero es el embudo comercial.

- `click` {"role":"button","name":"Reportes","within":"nav"}
- `wait` 500
- `click` {"role":"link","name":"Embudo","within":"nav"}
- `waitFor` {"role":"heading","name":"Embudo comercial","level":1}

## Paso 2 — Leer el embudo

Cada etapa muestra cuántos casos llegaron y qué porcentaje avanzó desde la etapa anterior: solicitudes, pre-reservas, verificadas, cotizaciones emitidas y reservas confirmadas.

- `highlight` {"css":"main ul, main ol"}

## Paso 3 — Cambiar el período

Ajusta las fechas Desde y Hasta, y si quieres el canal, y pulsa Consultar.

- `fill` {"role":"textbox","name":"Desde"}
- `click` {"role":"button","name":"Consultar"}
- `wait` 900

## Paso 4 — Descargar CSV

Con Descargar CSV obtienes los mismos datos en un archivo que puedes abrir en una hoja de cálculo.

- `download` {"role":"button","name":"Descargar CSV"}

## Paso 5 — Tiempos operativos

En Tiempos verás el promedio de respuesta a las solicitudes, de verificación y de emisión de cotizaciones, y los casos que requieren atención.

- `click` {"role":"link","name":"Tiempos","within":"nav"}
- `waitFor` {"role":"heading","name":"Tiempos operativos","level":1}
- `highlight` {"css":"main dl"}

## Paso 6 — Productos e ingresos

Productos e ingresos resume las ventas por moneda, lo recaudado y el saldo, y clasifica los servicios por reservas e ingresos.

- `click` {"role":"link","name":"Productos","within":"nav"}
- `waitFor` {"role":"heading","name":"Productos e ingresos","level":1}
- `highlight` {"role":"table","name":"Resumen de ventas por moneda"}
- `highlight` {"css":"main table","nth":1}

## Resumen

En resumen: el embudo te dice cuánto convierte cada etapa, los tiempos muestran dónde se demora el equipo y el reporte de productos qué se vende más. Filtra por fechas y exporta cuando lo necesites.

## outro

En el siguiente tutorial crearás una experiencia en el catálogo. Gracias por tu atención.
