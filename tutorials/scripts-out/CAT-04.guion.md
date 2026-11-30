# CAT-04 · Adicionales y categorías internas

**Categoría:** Configuración  
**Rol:** Operador o Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

Los adicionales son extras que el cliente puede sumar a un servicio, como un traslado o un seguro. Las categorías internas ayudan al equipo a ordenar y filtrar el catálogo.

## Objetivo

Aprenderás a crear un adicional y una categoría interna desde los Ajustes del catálogo.

## Paso 1 — Ajustes del catálogo

En CMS Turístico, abre Ajustes del catálogo. Arriba están los ajustes del sitio público y abajo los del catálogo interno.

- `ensureVisible` {"role":"link","name":"Ajustes del catálogo","within":"nav"}
- `click` {"role":"link","name":"Ajustes del catálogo","within":"nav"}
- `waitFor` {"role":"heading","name":"Ajustes del catálogo","level":1}
- `highlight` {"role":"heading","name":"Catálogo interno","level":2}

## Paso 2 — Nuevo adicional

Abre Adicionales y pulsa Nuevo adicional.

- `click` {"role":"link","name":"Adicionales","within":"main"}
- `click` {"role":"link","name":"Nuevo adicional"}
- `waitFor` {"role":"heading","name":"Nuevo complemento","level":1}

## Paso 3 — Datos del adicional

Escribe el nombre y la descripción, elige si se cobra por persona, por unidad o por servicio, y guarda.

- `type` {"role":"textbox","name":"Nombre *"}
- `type` {"role":"textbox","name":"Descripción"}
- `select` {"role":"combobox","name":"Unidad de cobro"}
- `click` {"role":"button","name":"Guardar"}
- `wait` 1500

## Paso 4 — Categorías internas

Ahora vuelve a los ajustes y abre Categorías internas. Esta taxonomía es solo para el equipo y no reemplaza las categorías públicas del sitio.

- `goto` ""
- `click` {"role":"link","name":"Categorías internas"}
- `waitFor` {"role":"heading","name":"Categorías","level":1}
- `highlight` {"css":"main p","nth":0}

## Paso 5 — Nueva categoría

Escribe el nombre de la nueva categoría y guarda. Aparecerá en la tabla y como opción en el editor de productos.

- `type` {"role":"textbox","name":"Nombre *"}
- `click` {"role":"button","name":"Guardar"}
- `wait` 1200
- `assertText` {"css":"main table"}
- `highlight` {"css":"main table"}

## Resumen

En resumen: los adicionales son extras con su unidad de cobro, las categorías internas ordenan el catálogo para el equipo y las categorías públicas se gestionan en los ajustes del sitio.

## outro

En el siguiente tutorial configurarás cómo se ve tu catálogo en el sitio. Gracias por tu atención.
