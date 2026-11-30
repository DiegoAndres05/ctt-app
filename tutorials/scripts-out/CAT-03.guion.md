# CAT-03 · Armar un paquete turístico

**Categoría:** Configuración  
**Rol:** Operador o Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

Un paquete combina varias experiencias y alojamientos en un itinerario de varios días. Su precio no es la suma de los componentes: lo defines explícitamente, como en cualquier producto.

## Objetivo

Vas a crear un paquete de tres días, añadir sus componentes por día, guardarlo y revisar el itinerario resultante.

## Paso 1 — Nuevo paquete

En CMS Turístico, abre Paquetes y pulsa Nuevo paquete. Fíjate en el aviso: el precio del paquete es explícito.

- `ensureVisible` {"role":"link","name":"Paquetes","within":"nav"}
- `click` {"role":"link","name":"Paquetes","within":"nav"}
- `click` {"role":"link","name":"Nuevo paquete"}
- `waitFor` {"role":"heading","name":"Nuevo paquete","level":1}
- `highlight` {"css":"main p","nth":0}

## Paso 2 — Datos del paquete

Escribe el nombre, una descripción y la duración en días y noches.

- `type` {"role":"textbox","name":"Nombre *"}
- `type` {"role":"textbox","name":"Descripción"}
- `type` {"role":"spinbutton","name":"Días de itinerario"}
- `type` {"role":"spinbutton","name":"Noches de itinerario"}

## Paso 3 — Componentes

Elige un producto, indica el día del itinerario y pulsa Añadir. Repite para cada componente.

- `select` {"role":"combobox","name":"Producto"}
- `click` {"role":"button","name":"+ Añadir"}
- `select` {"role":"combobox","name":"Producto"}
- `click` {"role":"button","name":"+ Añadir"}
- `select` {"role":"combobox","name":"Producto"}
- `type` {"role":"spinbutton","name":"Día"}
- `click` {"role":"button","name":"+ Añadir"}
- `highlight` {"role":"group","name":"Componentes"}

## Paso 4 — Guardar

Guarda el borrador. El panel muestra el resumen del paquete con su estado y el itinerario día por día.

- `click` {"role":"button","name":"Guardar borrador"}
- `waitForUrl` "^/cms/packages/[0-9a-f-]{36}$"
- `waitFor` {"role":"heading","name":"Itinerario"}

## Paso 5 — Resultado

El paquete queda en Borrador con sus componentes ordenados por día. Recuerda que su precio se define de forma explícita, no como suma de los componentes.

- `assertText` {"css":"main"}
- `assertText` {"css":"main"}
- `highlight` {"role":"heading","name":"Itinerario"}

## Resumen

En resumen: un paquete agrupa componentes del catálogo por día, se guarda primero como borrador y su precio se define de forma explícita.

## outro

En el siguiente tutorial crearás adicionales y categorías. Gracias por tu atención.
