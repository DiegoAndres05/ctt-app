# Informe de calidad · CFG-01

- **Estado:** passed
- **Archivo:** `output/CFG-01.mp4` (10.9 MB, 110.25 s)
- **Validado:** 2026-11-30T22:07:22.341Z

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
| Formato | Duración = línea de tiempo | ✅ | 110.25s vs 110.23s |
| Formato | Fuente nativa 1920×1080 (sin escalado) | ✅ | Grabación original capturada a 1920×1080 con deviceScaleFactor 1 |
| Reproducción | Decodificación completa sin errores | ✅ | ffmpeg decodificó todos los fotogramas y muestras |
| Imagen | Sin pantallas negras inesperadas (≥0,4 s) | ✅ | ninguna |
| Imagen | Demo sin imagen congelada ≥ 12 s | ✅ | sin tramos congelados largos |
| Audio | Sonoridad integrada −20…−14 LUFS | ✅ | -16.1 LUFS |
| Audio | Pico verdadero ≤ −1 dBFS (sin saturación) | ✅ | -5 dBFS |
| Audio | Sin silencios largos (> 6 s) | ✅ | ninguno |
| Sincronía | Voz alineada al inicio de cada paso (±1 fotograma) | ✅ | desfase máximo 1 fotogramas |
| Sincronía | La narración no invade el paso siguiente | ✅ | 5 pasos correctos |
| Sincronía | Cursor y clics registrados desde la interacción real | ✅ | 127 posiciones, 4 clics |
| Subtítulos | SRT/WebVTT válidos y sincronizados con la voz | ✅ | 27 subtítulos |
| Subtítulos | Velocidad de lectura ≤ 20 caracteres/s | ✅ | máximo 16.1 c/s |
| Subtítulos | WebVTT presente | ✅ | CFG-01.es.vtt |
| Funcional | Operación demostrada verificada en la app real | ✅ | Por seguridad no la volveremos a mostrar, Vigente, Publicación directa · /cms/settings/cutover |
| Funcional | Entorno local (sin producción) | ✅ | http://localhost:4300 |
| Privacidad | Sin tokens, contraseñas, tarjetas ni correos reales | ✅ | solo dominios .test y datos ficticios |
| Privacidad | Inicio de sesión fuera de cámara | ✅ | La grabación empieza después de autenticar; el campo contraseña nunca se filma. |
| Privacidad | Enlaces con token y claves difuminados | ✅ | Mecanismo activo en la grabación (difumina /q/…, /r/… y pk_…); comprobación visual en los fotogramas de revisión, sin OCR. |
| Imagen | Fotogramas de revisión extraídos | ✅ | reports/CFG-01/frames/ (11) + contact-sheet.jpg |
