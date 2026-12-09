# Informe de calidad · ERR-01

- **Estado:** passed_with_warnings
- **Archivo:** `output/ERR-01.mp4` (13.8 MB, 129.88 s)
- **Validado:** 2026-12-02T15:29:21.353Z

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
| Formato | Duración = línea de tiempo | ✅ | 129.88s vs 129.87s |
| Formato | Fuente nativa 1920×1080 (sin escalado) | ✅ | Grabación original capturada a 1920×1080 con deviceScaleFactor 1 |
| Reproducción | Decodificación completa sin errores | ✅ | ffmpeg decodificó todos los fotogramas y muestras |
| Imagen | Sin pantallas negras inesperadas (≥0,4 s) | ✅ | ninguna |
| Imagen | Demo sin imagen congelada ≥ 12 s | ✅ | sin tramos congelados largos |
| Audio | Sonoridad integrada −20…−14 LUFS | ✅ | -16.2 LUFS |
| Audio | Pico verdadero ≤ −1 dBFS (sin saturación) | ✅ | -4.6 dBFS |
| Audio | Sin silencios largos (> 6 s) | ⚠️ | 1: 9.259042 s |
| Sincronía | Voz alineada al inicio de cada paso (±1 fotograma) | ✅ | desfase máximo 1 fotogramas |
| Sincronía | La narración no invade el paso siguiente | ✅ | 6 pasos correctos |
| Sincronía | Cursor y clics registrados desde la interacción real | ✅ | 681 posiciones, 21 clics |
| Subtítulos | SRT/WebVTT válidos y sincronizados con la voz | ✅ | 29 subtítulos |
| Subtítulos | Velocidad de lectura ≤ 20 caracteres/s | ✅ | máximo 15.3 c/s |
| Subtítulos | WebVTT presente | ✅ | ERR-01.es.vtt |
| Funcional | Operación demostrada verificada en la app real | ✅ | /dashboard · /sales/reservations/new |
| Funcional | Entorno local (sin producción) | ✅ | http://localhost:4300 |
| Privacidad | Sin tokens, contraseñas, tarjetas ni correos reales | ✅ | solo dominios .test y datos ficticios |
| Privacidad | Inicio de sesión fuera de cámara | ✅ | La grabación empieza después de autenticar; el campo contraseña nunca se filma. |
| Privacidad | Enlaces con token y claves difuminados | ✅ | Mecanismo activo en la grabación (difumina /q/…, /r/… y pk_…); comprobación visual en los fotogramas de revisión, sin OCR. |
| Imagen | Fotogramas de revisión extraídos | ✅ | reports/ERR-01/frames/ (12) + contact-sheet.jpg |
