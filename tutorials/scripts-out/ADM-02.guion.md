# ADM-02 · Roles y permisos

**Categoría:** Administración  
**Rol:** Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

El panel tiene tres roles fijos: Administrador, Operador y Agente. No se crean roles nuevos ni se cambian sus permisos; lo que haces es asignar a cada persona el rol que corresponde a su trabajo.

## Objetivo

Revisaremos la descripción de cada rol, la matriz de permisos por sección y cómo ver quién tiene cada uno.

## Paso 1 — Abrir Roles y permisos

En Configuración, abre Roles y permisos. Es una página de consulta.

- `ensureVisible` {"role":"link","name":"Roles y permisos","within":"nav"}
- `click` {"role":"link","name":"Roles y permisos","within":"nav"}
- `waitFor` {"role":"heading","name":"Roles y permisos","level":1}
- `assertText` {"css":"main table"}

## Paso 2 — Administrador

El Administrador gestiona la organización, los colaboradores, la auditoría y todo el contenido, incluida la publicación del sitio.

- `highlight` {"role":"listitem","hasText":"Administra la organización"}

## Paso 3 — Operador

El Operador edita el catálogo y las fichas públicas, pero no administra usuarios ni la publicación del sitio.

- `highlight` {"role":"listitem","hasText":"Edita el catálogo"}

## Paso 4 — Agente

El Agente atiende a los clientes: solicitudes, pre-reservas, cotizaciones y reservas. En el catálogo solo consulta.

- `highlight` {"role":"listitem","hasText":"No crea ni publica"}

## Paso 5 — La matriz

La matriz resume, sección por sección, si cada rol administra, edita, consulta o no tiene acceso.

- `scrollTo` {"css":"main table"}
- `highlight` {"css":"main table"}

## Paso 6 — Quién tiene cada rol

Cada tarjeta indica cuántas personas activas tienen ese rol. Con Ver abres la lista de usuarios de ese rol.

- `scrollTop` ""
- `click` {"role":"link","name":"Ver Operador"}
- `waitFor` {"role":"heading","name":"Usuarios","level":1}
- `highlight` {"css":"main table"}
- `assertText` {"css":"main table"}

## Resumen

En resumen: el administrador gestiona la organización y la publicación, el operador el catálogo, y el agente la atención comercial. Asigna siempre el rol más limitado que permita hacer el trabajo.

## outro

En el siguiente tutorial consultarás la auditoría. Gracias por tu atención.
