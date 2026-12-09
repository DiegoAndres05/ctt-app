# Informe de calidad · OP-04

- **Estado:** passed
- **Archivo:** `output/OP-04.mp4` (12.8 MB, 119.85 s)
- **Validado:** 2026-11-30T22:10:41.063Z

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
| Formato | Duración = línea de tiempo | ✅ | 119.85s vs 119.83s |
| Formato | Fuente nativa 1920×1080 (sin escalado) | ✅ | Grabación original capturada a 1920×1080 con deviceScaleFactor 1 |
| Reproducción | Decodificación completa sin errores | ✅ | ffmpeg decodificó todos los fotogramas y muestras |
| Imagen | Sin pantallas negras inesperadas (≥0,4 s) | ✅ | ninguna |
| Imagen | Demo sin imagen congelada ≥ 12 s | ✅ | sin tramos congelados largos |
| Audio | Sonoridad integrada −20…−14 LUFS | ✅ | -16.1 LUFS |
| Audio | Pico verdadero ≤ −1 dBFS (sin saturación) | ✅ | -4.5 dBFS |
| Audio | Sin silencios largos (> 6 s) | ✅ | ninguno |
| Sincronía | Voz alineada al inicio de cada paso (±1 fotograma) | ✅ | desfase máximo 0 fotogramas |
| Sincronía | La narración no invade el paso siguiente | ✅ | 8 pasos correctos |
| Sincronía | Cursor y clics registrados desde la interacción real | ✅ | 186 posiciones, 7 clics |
| Subtítulos | SRT/WebVTT válidos y sincronizados con la voz | ✅ | 31 subtítulos |
| Subtítulos | Velocidad de lectura ≤ 20 caracteres/s | ✅ | máximo 16.5 c/s |
| Subtítulos | WebVTT presente | ✅ | OP-04.es.vtt |
| Funcional | Operación demostrada verificada en la app real | ✅ | PRE-00011, Pendiente de verificación, En pre-reserva · /sales/pre-reservations/<uuid> |
| Funcional | Entorno local (sin producción) | ✅ | http://localhost:4300 |
| Privacidad | Sin tokens, contraseñas, tarjetas ni correos reales | ✅ | solo dominios .test y datos ficticios |
| Privacidad | Inicio de sesión fuera de cámara | ✅ | La grabación empieza después de autenticar; el campo contraseña nunca se filma. |
| Privacidad | Enlaces con token y claves difuminados | ✅ | Mecanismo activo en la grabación (difumina /q/…, /r/… y pk_…); comprobación visual en los fotogramas de revisión, sin OCR. |
| Imagen | Fotogramas de revisión extraídos | ✅ | reports/OP-04/frames/ (14) + contact-sheet.jpg |
