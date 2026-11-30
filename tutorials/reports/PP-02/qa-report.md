# Informe de calidad · PP-02

- **Estado:** passed_with_warnings
- **Archivo:** `output/PP-02.mp4` (9.5 MB, 171.35 s)
- **Validado:** 2026-11-30T16:39:06.438Z

| Área | Comprobación | Resultado | Detalle |
| --- | --- | --- | --- |
| Formato | Contenedor MP4 | ✅ | mov,mp4,m4a,3gp,3g2,mj2 |
| Formato | Códec de video H.264 | ✅ | h264 (High) |
| Formato | Resolución 1920×1080 | ✅ | 1920×1080 |
| Formato | Relación de aspecto 16:9 | ✅ | 16:9 |
| Formato | 30 FPS constantes | ✅ | r=30/1 avg=30/1 |
| Formato | Píxel yuv420p (compatibilidad) | ✅ | yuv420p |
| Formato | Audio AAC | ✅ | aac 48000 Hz 2 ch |
| Formato | Pista de subtítulos (mov_text, es) | ✅ | mov_text lang=spa |
| Formato | Duración = línea de tiempo | ✅ | 171.35s vs 171.33s |
| Formato | Fuente nativa 1920×1080 (sin escalado) | ✅ | Grabación original capturada a 1920×1080 con deviceScaleFactor 1 |
| Reproducción | Decodificación completa sin errores | ✅ | ffmpeg decodificó todos los fotogramas y muestras |
| Imagen | Sin pantallas negras inesperadas (≥0,4 s) | ✅ | ninguna |
| Audio | Sonoridad integrada −20…−14 LUFS | ✅ | -16.1 LUFS |
| Audio | Pico verdadero ≤ −1 dBFS (sin saturación) | ✅ | -5.1 dBFS |
| Audio | Sin silencios largos (> 6 s) | ⚠️ | 1: 91.726125 s |
| Sincronía | Voz alineada al inicio de cada paso (±1 fotograma) | ✅ | desfase máximo 1 fotogramas |
| Sincronía | La narración no invade el paso siguiente | ✅ | 5 pasos correctos |
| Sincronía | Cursor y clics registrados desde la interacción real | ✅ | 111 posiciones, 5 clics |
| Subtítulos | SRT/WebVTT válidos y sincronizados con la voz | ✅ | 21 subtítulos |
| Subtítulos | Velocidad de lectura ≤ 20 caracteres/s | ✅ | máximo 17.0 c/s |
| Subtítulos | WebVTT presente | ✅ | PP-02.es.vtt |
| Funcional | Operación demostrada verificada en la app real | ✅ | Viajes Paredes Demo · /dashboard |
| Funcional | Entorno local (sin producción) | ✅ | http://localhost:4300 |
| Privacidad | Sin tokens, contraseñas, tarjetas ni correos reales | ✅ | solo dominios .test y datos ficticios |
| Privacidad | Contraseñas de prueba enmascaradas en pantalla | ✅ | Cuenta de prueba creada en la preparación; los campos de contraseña se graban enmascarados. |
| Privacidad | Enlaces con token y claves difuminados | ✅ | Mecanismo activo en la grabación (difumina /q/…, /r/… y pk_…); comprobación visual en los fotogramas de revisión, sin OCR. |
| Imagen | Fotogramas de revisión extraídos | ✅ | reports/PP-02/frames/ (11) + contact-sheet.jpg |
