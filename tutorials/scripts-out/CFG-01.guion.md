# CFG-01 · Conectar tu sitio: clave pública, migración y publicación

**Categoría:** Configuración  
**Rol:** Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

Para que tu página web muestre el catálogo y reciba solicitudes de viajeros, necesita una clave pública de tu agencia. En este tutorial también verás cómo funciona la migración desde un sitio o un blog anterior.

## Objetivo

Vas a generar la clave pública, entender cuándo regenerarla o revocarla y revisar las pantallas de migración y de publicación del sitio.

## Paso 1 — Clave pública

En Ajustes del catálogo, abre Clave pública. Lee el aviso: la clave solo sirve para leer lo publicado y enviar solicitudes.

- `goto` ""
- `click` {"role":"link","name":"Clave pública"}
- `waitFor` {"role":"heading","name":"Clave pública","level":1}
- `highlight` {"css":"main p","nth":0}

## Paso 2 — Regenerar la clave

Pulsa Regenerar clave y confirma con Generar clave nueva. La clave completa se muestra una sola vez; en este video aparece difuminada. Si tu agencia aún no tiene clave, el botón se llama Generar clave.

- `click` {"role":"button","name":"Regenerar clave"}
- `highlight` {"role":"dialog"}
- `click` {"role":"button","name":"Generar clave nueva"}
- `waitFor` {"role":"heading","name":"Copia tu clave ahora","level":2}
- `wait` 600
- `highlight` {"role":"heading","name":"Copia tu clave ahora","level":2}
- `assertText` {"css":"main"}

## Paso 3 — Claves vigentes

Después de copiarla, pulsa Ya la guardé. La tabla muestra tus claves con su estado. Al regenerar, la anterior sigue funcionando siete días; Revocar la corta de inmediato.

- `click` {"role":"button","name":"Ya la guardé"}
- `wait` 800
- `highlight` {"css":"main table"}
- `assertText` {"css":"main table"}

## Paso 4 — Migración del blog

Si tu agencia ya tenía un blog, por ejemplo en WordPress, la pantalla Migración del blog copia sus artículos con el mismo slug y fecha. Si no tienes blog previo, no la necesitas.

- `goto` ""
- `waitFor` {"role":"heading","name":"Migración del blog","level":1}
- `highlight` {"css":"main p","nth":0}

## Paso 5 — Publicación del sitio

Publicación del sitio indica cómo llega tu catálogo a la web. En publicación directa, lo que publicas en el panel aparece en el sitio sin pasos de copia.

- `goto` ""
- `waitFor` {"role":"heading","name":"Publicación del sitio","level":1}
- `highlight` {"css":"main dl"}
- `assertText` {"css":"main dl"}

## Resumen

En resumen: la clave pública solo permite leer lo publicado y enviar solicitudes, se muestra una sola vez, al regenerarla la anterior sigue activa siete días y las pantallas de migración solo aplican si vienes de otro sitio.

## outro

Gracias por tu atención.
