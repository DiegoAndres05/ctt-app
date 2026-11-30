# ADM-01 · Gestionar los usuarios de tu equipo

**Categoría:** Administración  
**Rol:** Administrador  
**Voz:** Paulina (macOS, local)

## Introducción

Como administrador decides quién entra al panel y con qué rol. Cada persona debe tener su propia cuenta: así la auditoría registra quién hizo cada cambio y puedes retirar un acceso en segundos.

## Objetivo

Aprenderás a consultar el equipo, crear un colaborador, cambiar su rol y desactivar su acceso.

## Paso 1 — Abrir Usuarios

En el menú, abre Configuración y luego Usuarios. La tabla muestra el rol, el estado y el último acceso de cada persona.

- `ensureVisible` {"role":"link","name":"Usuarios","within":"nav"}
- `click` {"role":"link","name":"Usuarios","within":"nav"}
- `waitFor` {"role":"heading","name":"Usuarios","level":1}
- `highlight` {"css":"main table"}

## Paso 2 — Nuevo colaborador

Pulsa Nuevo usuario. Escribe el nombre completo y el correo corporativo de la persona.

- `click` {"role":"link","name":"Nuevo usuario"}
- `waitFor` {"role":"heading","name":"Nuevo colaborador","level":1}
- `type` {"role":"textbox","name":"Nombre completo *"}
- `type` {"role":"textbox","name":"Correo corporativo *"}

## Paso 3 — Rol y contraseña temporal

Elige su rol y define una contraseña temporal de al menos ocho caracteres. Compártela por un canal seguro: la persona deberá cambiarla en su primer ingreso.

- `select` {"role":"combobox","name":"Rol *"}
- `type` {"role":"textbox","name":"Contraseña temporal *"}

## Paso 4 — Crear

Pulsa Crear colaborador. Se abre su ficha con los datos de la cuenta y el cambio de contraseña pendiente.

- `click` {"role":"button","name":"Crear colaborador"}
- `waitForUrl` "^/settings/users/[0-9a-f-]{36}$"
- `assertText` {"css":"main h1"}
- `highlight` {"role":"heading","name":"Datos de la cuenta","level":2}

## Paso 5 — Cambiar el rol

Si sus responsabilidades cambian, elige otro rol y pulsa Cambiar rol. El cambio queda registrado en la auditoría.

- `select` {"role":"combobox","name":"Rol asignado"}
- `click` {"role":"button","name":"Cambiar rol"}
- `wait` 1200
- `highlight` {"role":"combobox","name":"Rol asignado"}

## Paso 6 — Desactivar

Cuando alguien deja el equipo, cambia el estado a Inactivo y pulsa Actualizar estado. Pierde el acceso, pero su historial se conserva.

- `select` {"role":"combobox","name":"Estado de la cuenta"}
- `click` {"role":"button","name":"Actualizar estado"}
- `wait` 1500
- `reload` ""
- `assertValue` {"role":"combobox","name":"Estado de la cuenta"}
- `highlight` {"role":"combobox","name":"Estado de la cuenta"}

## Resumen

Recuerda: una cuenta por persona, contraseña temporal por un canal seguro, el rol adecuado a cada responsabilidad y desactivación inmediata cuando alguien deja el equipo.

## outro

En el siguiente tutorial revisarás la matriz de roles y permisos. Gracias por tu atención.
