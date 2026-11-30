# Academia CTTAdmin — pipeline de video tutoriales

Produce videos tutoriales **reales** (MP4) del panel CTTAdmin de forma reproducible:
el navegador ejecuta la operación en la app local, se graba a 1920×1080 nativo, se narra
con voz local y se compone con Remotion. Vive aparte del código de negocio: paquete npm
propio, no lo compila Angular y ESLint lo ignora.

```
narración (say) ──► timing.json ──► grabación Playwright (ritmo = narración) ──► events.json + screen.mp4
                                                                                   │
storyboard.json ─────────────────────────────────────────────────────────────────┼──► timeline.json ──► Remotion ──► output/<ID>.mp4
                                                                                   └──► SRT / WebVTT / miniatura / guion / transcripción
                                                                                                         ──► validate (ffprobe/ffmpeg) ──► reports/<ID>/qa-report.md
```

## Requisitos (verificados en este Mac)

| Herramienta | Uso | Notas |
| --- | --- | --- |
| Node ≥ 20 + npm | scripts | Mismo gestor que la app |
| Docker + Supabase CLI | base local | `supabase start` en la raíz |
| Angular dev server | app a grabar | `npm start -- --port 4300` (o la config `ctt-app-dev-4300`) |
| FFmpeg / FFprobe | codificación y QA | libx264 + AAC |
| macOS `say` (voz **Paulina**, es-MX) | narración | Local, sin costo |
| Playwright Chromium | grabación | Chromium completo en headless nuevo (respeta `es-CO`) |
| Remotion 4 | composición | Binario `compositor-darwin-x64` (Intel) |

Instalación: `npm run tutorials:install` (desde la raíz).

## Comandos

Desde la raíz del repositorio (equivalentes `npm run <x>` dentro de `tutorials/`):

| Comando | Qué hace |
| --- | --- |
| `npm run tutorials:fixtures` | Crea el tenant ficticio «Agencia Demo Academia» en la base **local** (aditivo, idempotente). |
| `npm run tutorials:discover` | Recorre todas las rutas con cada rol y guarda inventario + capturas en `reports/discovery/`. |
| `npm run tutorials:narrate -- OP-01` | Genera `audio/OP-01/*.wav` y `timing.json`. |
| `npm run tutorials:record -- OP-01` | Graba la demo real → `recordings/OP-01/`. |
| `npm run tutorials:render -- OP-01` | Compone y empaqueta → `output/OP-01.mp4`, subtítulos, miniatura, guion. |
| `npm run tutorials:validate -- OP-01` | QA técnico y editorial → `reports/OP-01/qa-report.md`. Sale con código ≠ 0 si falla. |
| `npm run tutorials:build -- OP-01` / `-- --all` | Todo lo anterior, **un video a la vez**, y actualiza `manifest.json`. |
| `npm --prefix tutorials run studio` | Remotion Studio para revisar o ajustar la composición. |

Contraseña de las cuentas de prueba: variable `TUTORIALS_DEMO_PASSWORD`; si no existe, se lee
del encabezado de `fixtures/academy-tenant.sql` (cuentas `*@academia-demo.test`, solo local).

## Estructura

```
tutorials/
  config/pipeline.config.json   voz, resolución, colores, URL local, cuentas
  fixtures/academy-tenant.sql   tenant ficticio aislado por RLS
  scenarios/personas.json       personas ficticias rotativas (.test)
  storyboards/catalog.json      catálogo educativo (30 videos, 8 categorías)
  storyboards/<ID>.json         storyboard ejecutable: escenas, narración y acciones
  scripts/                      discover · narrate · record · render · validate · build · manifest
  remotion/src/                 componentes: portada, tarjetas, demo (cursor, clics, zoom,
                                resaltado, pasos, llamadas), subtítulos, cierre
  audio/ recordings/ output/ thumbnails/ captions/ scripts-out/ reports/
  manifest.json                 estado de producción y validación de cada tutorial
```

## Storyboard ejecutable

Cada segmento de la demo tiene `step` (indicador en pantalla), `narration` y `actions`.
Acciones: `click`, `type` (escritura progresiva), `fill` (fechas), `select`, `check`,
`scrollTo` (suave), `highlight` (con `zoom` opcional), `ensureVisible`, `wait`, `waitFor`,
`waitForUrl` y `assertText` (verifica el resultado real; si falla, la grabación falla).
Objetivos: `{ role, name }`, `{ label }`, `{ text }` o `{ css }`, con `within` y `nth`.
Variables: `{{persona.first|last|email|phone}}`, `{{date+N}}` (fecha local + N días).

**Sincronía:** la voz se genera primero; cada paso dura al menos lo que su narración y el
grabador registra cuándo empezó. Remotion coloca cada audio en ese instante, de modo que
voz, cursor, clics y resaltados quedan alineados por construcción.

## Notas de render (Mac Intel, 16 GB)

- La grabación se extrae a una secuencia JPEG antes del render; Remotion solo coloca imágenes
  (decodificar video dentro del render agotaba la memoria con Docker activo).
- Renderiza un video a la vez con `scripts/render-all.sh` bajo `caffeinate -ims`; con el Mac
  suspendido (tapa cerrada) el render se detiene.
- Concurrencia en `config/pipeline.config.json` (`renderConcurrency`, 4 por defecto).

## Garantías

- Solo hosts `localhost`/`127.0.0.1`: el navegador bloquea cualquier otra petición.
- Login fuera de cámara; datos 100 % ficticios (.test); sin tokens ni claves en pantalla.
- No modifica lógica de negocio, APIs, permisos ni migraciones.
- `validate` no aprueba un archivo inexistente o que no decodifica.

## Qué se versiona

Se versionan código, configuración, storyboards, guiones, subtítulos, `manifest.json` e
informes de QA. Audio, grabaciones, MP4 finales y miniaturas se regeneran y están en
`.gitignore` (usa Git LFS o un bucket si quieres conservarlos).
