# ADM-03 · Consultar la auditoría

**Categoría:** Administración  
**Rol:** Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

La auditoría registra las acciones importantes del panel: accesos, cambios de usuarios, emisiones de cotizaciones, reservas y publicaciones. Sirve para resolver dudas y revisar la seguridad, y no guarda datos personales de los clientes.

## Objetivo

Aprenderás a leer cada registro y a filtrar la auditoría por evento, por persona y por fechas.

## Paso 1 — Abrir Auditoría

En Configuración, abre Auditoría. Los eventos más recientes aparecen primero.

- `ensureVisible` {"role":"link","name":"Auditoría","within":"nav"}
- `click` {"role":"link","name":"Auditoría","within":"nav"}
- `waitFor` {"role":"heading","name":"Auditoría","level":1}
- `highlight` {"css":"main table"}

## Paso 2 — Leer una fila

Cada fila indica la fecha, el evento, quién lo hizo, si fue correcto o fallido, y sobre qué tipo de recurso.

- `highlight` {"css":"main tbody tr","nth":0}

## Paso 3 — Filtrar por evento

Para investigar algo concreto, elige el tipo de evento. Por ejemplo, Cotización emitida.

- `select` {"role":"combobox","name":"Tipo de evento"}

## Paso 4 — Persona y fechas

Acota por la persona que actuó y por un rango de fechas, y pulsa Filtrar.

- `select` {"role":"combobox","name":"Actor"}
- `fill` {"role":"textbox","name":"Desde"}
- `click` {"role":"button","name":"Filtrar"}
- `wait` 1200
- `assertText` {"css":"main table"}
- `highlight` {"css":"main table"}

## Resumen

Recuerda: la auditoría no se puede modificar; fíltrala por evento, persona y fechas, revisa los intentos fallidos y ten presente que no almacena datos personales de los clientes.

## outro

En el siguiente tutorial configurarás las condiciones de cotización. Gracias por tu atención.
