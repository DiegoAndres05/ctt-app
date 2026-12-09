# Informe de calidad · CAT-06

- **Estado:** passed_with_warnings
- **Archivo:** `output/CAT-06.mp4` (11.1 MB, 113.81 s)
- **Validado:** 2026-11-30T22:07:07.668Z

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
| Formato | Duración = línea de tiempo | ✅ | 113.81s vs 113.80s |
| Formato | Fuente nativa 1920×1080 (sin escalado) | ✅ | Grabación original capturada a 1920×1080 con deviceScaleFactor 1 |
| Reproducción | Decodificación completa sin errores | ✅ | ffmpeg decodificó todos los fotogramas y muestras |
| Imagen | Sin pantallas negras inesperadas (≥0,4 s) | ✅ | ninguna |
| Imagen | Demo sin imagen congelada ≥ 12 s | ✅ | sin tramos congelados largos |
| Audio | Sonoridad integrada −20…−14 LUFS | ✅ | -16.2 LUFS |
| Audio | Pico verdadero ≤ −1 dBFS (sin saturación) | ✅ | -4.7 dBFS |
| Audio | Sin silencios largos (> 6 s) | ⚠️ | 1: 6.266208 s |
| Sincronía | Voz alineada al inicio de cada paso (±1 fotograma) | ✅ | desfase máximo 0 fotogramas |
| Sincronía | La narración no invade el paso siguiente | ✅ | 7 pasos correctos |
| Sincronía | Cursor y clics registrados desde la interacción real | ✅ | 331 posiciones, 11 clics |
| Subtítulos | SRT/WebVTT válidos y sincronizados con la voz | ✅ | 25 subtítulos |
| Subtítulos | Velocidad de lectura ≤ 20 caracteres/s | ✅ | máximo 18.0 c/s |
| Subtítulos | WebVTT presente | ✅ | CAT-06.es.vtt |
| Funcional | Operación demostrada verificada en la app real | ✅ | What to take to a beach day on the islands, Publicad · /cms/blog/<uuid> |
| Funcional | Entorno local (sin producción) | ✅ | http://localhost:4300 |
| Privacidad | Sin tokens, contraseñas, tarjetas ni correos reales | ✅ | solo dominios .test y datos ficticios |
| Privacidad | Inicio de sesión fuera de cámara | ✅ | La grabación empieza después de autenticar; el campo contraseña nunca se filma. |
| Privacidad | Enlaces con token y claves difuminados | ✅ | Mecanismo activo en la grabación (difumina /q/…, /r/… y pk_…); comprobación visual en los fotogramas de revisión, sin OCR. |
| Imagen | Fotogramas de revisión extraídos | ✅ | reports/CAT-06/frames/ (13) + contact-sheet.jpg |
