# Informe de calidad · FLU-01

- **Estado:** passed_with_warnings
- **Archivo:** `output/FLU-01.mp4` (12.5 MB, 134.02 s)
- **Validado:** 2026-11-30T22:08:58.441Z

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
| Formato | Duración = línea de tiempo | ✅ | 134.02s vs 134.00s |
| Formato | Fuente nativa 1920×1080 (sin escalado) | ✅ | Grabación original capturada a 1920×1080 con deviceScaleFactor 1 |
| Reproducción | Decodificación completa sin errores | ✅ | ffmpeg decodificó todos los fotogramas y muestras |
| Imagen | Sin pantallas negras inesperadas (≥0,4 s) | ✅ | ninguna |
| Imagen | Demo sin imagen congelada ≥ 12 s | ✅ | sin tramos congelados largos |
| Audio | Sonoridad integrada −20…−14 LUFS | ✅ | -15.9 LUFS |
| Audio | Pico verdadero ≤ −1 dBFS (sin saturación) | ✅ | -4.5 dBFS |
| Audio | Sin silencios largos (> 6 s) | ⚠️ | 2: 6.978125, 7.2705 s |
| Sincronía | Voz alineada al inicio de cada paso (±1 fotograma) | ✅ | desfase máximo 1 fotogramas |
| Sincronía | La narración no invade el paso siguiente | ✅ | 7 pasos correctos |
| Sincronía | Cursor y clics registrados desde la interacción real | ✅ | 1242 posiciones, 40 clics |
| Subtítulos | SRT/WebVTT válidos y sincronizados con la voz | ✅ | 33 subtítulos |
| Subtítulos | Velocidad de lectura ≤ 20 caracteres/s | ✅ | máximo 15.8 c/s |
| Subtítulos | WebVTT presente | ✅ | FLU-01.es.vtt |
| Funcional | Operación demostrada verificada en la app real | ✅ | SOL-00027, PRE-00018, COT-00010, Aceptada, RSV-00004 · /sales/reservations/<uuid> |
| Funcional | Entorno local (sin producción) | ✅ | http://localhost:4300 |
| Privacidad | Sin tokens, contraseñas, tarjetas ni correos reales | ✅ | solo dominios .test y datos ficticios |
| Privacidad | Inicio de sesión fuera de cámara | ✅ | La grabación empieza después de autenticar; el campo contraseña nunca se filma. |
| Privacidad | Enlaces con token y claves difuminados | ✅ | Mecanismo activo en la grabación (difumina /q/…, /r/… y pk_…); comprobación visual en los fotogramas de revisión, sin OCR. |
| Imagen | Fotogramas de revisión extraídos | ✅ | reports/FLU-01/frames/ (13) + contact-sheet.jpg |
