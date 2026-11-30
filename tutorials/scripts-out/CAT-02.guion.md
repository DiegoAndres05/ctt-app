# CAT-02 · Gestionar alojamientos

**Categoría:** Configuración  
**Rol:** Operador o Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

Los alojamientos funcionan como las experiencias, pero con datos propios: el tipo de inmueble, la ubicación, los horarios de entrada y salida y la ocupación máxima. Normalmente se cobran por noche.

## Objetivo

Vas a crear un alojamiento, completar sus datos operativos, definir su tarifa por noche y activarlo.

## Paso 1 — Nuevo alojamiento

En CMS Turístico, abre Alojamientos y pulsa Nuevo alojamiento.

- `ensureVisible` {"role":"link","name":"Alojamientos","within":"nav"}
- `click` {"role":"link","name":"Alojamientos","within":"nav"}
- `click` {"role":"link","name":"Nuevo alojamiento"}
- `waitFor` {"role":"heading","name":"Nuevo alojamiento","level":1}

## Paso 2 — Datos básicos

Escribe el nombre interno del alojamiento y, si quieres, una nota para el equipo.

- `type` {"role":"textbox","name":"Nombre *"}
- `type` {"role":"textbox","name":"Descripción interna"}

## Paso 3 — Detalles operativos

El tipo de inmueble y la ubicación son obligatorios. También puedes indicar los horarios de entrada y salida, y la ocupación máxima.

- `type` {"role":"textbox","name":"Tipo de inmueble *"}
- `type` {"role":"textbox","name":"Ubicación *"}
- `highlight` {"role":"textbox","name":"Check-in"}
- `type` {"role":"spinbutton","name":"Ocupación máxima"}

## Paso 4 — Guardar borrador

Guarda el borrador. El contenido público en dos idiomas se completa igual que en una experiencia.

- `click` {"role":"button","name":"Guardar borrador"}
- `waitForUrl` "^/cms/accommodations/[0-9a-f-]{36}$"
- `waitFor` {"role":"button","name":"Guardar tarifa"}

## Paso 5 — Tarifa por noche

En la sección de precios elige el tipo de cobro Por noche, escribe el monto y guarda la tarifa.

- `scrollTo` {"role":"heading","name":"Definir o versionar tarifa","level":3}
- `select` {"role":"combobox","name":"Tipo de cobro"}
- `type` {"role":"spinbutton","name":"Monto"}
- `click` {"role":"button","name":"Guardar tarifa"}
- `wait` 1500

## Paso 6 — Activar

Activa el alojamiento para que el equipo pueda incluirlo en pre-reservas y paquetes.

- `scrollTo` {"role":"combobox","name":"Estado comercial"}
- `select` {"role":"combobox","name":"Estado comercial"}
- `click` {"role":"button","name":"Actualizar estado"}
- `wait` 1500
- `assertText` {"css":"main"}
- `highlight` {"role":"heading","name":"Publicación","level":2}

## Resumen

Recuerda: el tipo de inmueble y la ubicación son obligatorios, indica horarios y ocupación, cobra por noche y activa el alojamiento solo cuando tenga tarifa vigente.

## outro

En el siguiente tutorial armarás un paquete turístico. Gracias por tu atención.
