# NAV-01 · Recorrido por el panel: menú, búsqueda y secciones

**Categoría:** Navegación general  
**Rol:** Cualquier colaborador  
**Voz:** Paulina (macOS, local)

## Introducción

El panel reúne el trabajo comercial, la operación y el catálogo de tu agencia. Antes de empezar conviene saber dónde está cada cosa y cómo encontrar un caso rápidamente.

## Objetivo

Vas a recorrer las secciones del menú, leer la barra superior, usar la búsqueda global y contraer el menú para ganar espacio.

## Paso 1 — El menú lateral

El menú tiene dos bloques. Operaciones reúne el Dashboard, el trabajo Comercial y los Reportes. Gestión y ajustes reúne la Configuración y el CMS Turístico.

- `highlight` {"role":"navigation","name":"Principal"}
- `assertText` {"role":"navigation","name":"Principal"}

## Paso 2 — Comercial

Comercial contiene el recorrido completo del caso: solicitudes, pre-reservas, cotizaciones, reservas, verificación y clientes.

- `ensureVisible` {"role":"link","name":"Solicitudes","within":"nav"}
- `hover` {"role":"link","name":"Solicitudes","within":"nav"}
- `hover` {"role":"link","name":"Reservas","within":"nav"}
- `hover` {"role":"link","name":"Clientes","within":"nav"}

## Paso 3 — Gestión y ajustes

Configuración agrupa usuarios, roles, condiciones de cotización y auditoría. El CMS Turístico contiene experiencias, alojamientos, paquetes, el blog y los ajustes del catálogo.

- `click` {"role":"button","name":"Configuración","within":"nav"}
- `wait` 900
- `click` {"role":"button","name":"CMS Turístico","within":"nav"}
- `wait` 900

## Paso 4 — La barra superior

La barra superior muestra tu nombre, tu rol y tu agencia, y el botón para cerrar sesión.

- `highlight` {"text":"Agencia Demo Academia","exact":true,"nth":0}

## Paso 5 — Búsqueda global

Para encontrar un caso desde cualquier pantalla, pulsa la tecla barra y escribe una referencia o el nombre del cliente. Con las flechas eliges el resultado y con Enter lo abres.

- `press` 700
- `typeKeys` ""
- `wait` 1500
- `press` 500
- `press` 800
- `waitForUrl` "^/sales/(customers|requests)/"
- `assertUrl` "^/sales/(customers|requests)/[0-9a-f-]{36}$"

## Paso 6 — Contraer el menú

Si necesitas más espacio en pantalla, contrae el menú. Los íconos siguen disponibles y puedes expandirlo cuando quieras.

- `click` {"role":"button","name":"Contraer menú","within":"nav"}
- `wait` 1500
- `click` {"role":"button","name":"Expandir menú","within":"nav"}

## Resumen

Recuerda: en Operaciones está el trabajo diario, en Gestión y ajustes la configuración y el catálogo, la tecla barra abre la búsqueda y puedes contraer el menú cuando lo necesites.

## outro

En el siguiente tutorial aprenderás a leer tu Dashboard. Gracias por tu atención.
