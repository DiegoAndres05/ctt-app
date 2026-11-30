# Hallazgos sobre la aplicación detectados durante la producción

No se modificó el código de la aplicación. Se documentan para el equipo de producto.

| # | Pantalla | Hallazgo | Evidencia |
| --- | --- | --- | --- |
| 1 | Confirmar reserva (`/sales/reservations/new`) | «Referencia de transferencia» no está marcada como obligatoria, pero `confirm_reservation` la exige (1–80 caracteres). El panel solo muestra «Revisa los datos ingresados e inténtalo de nuevo» y oculta el formulario. Lo mismo ocurre con el documento de cada pasajero. | `supabase/migrations/051_us1_confirm_reservation.sql` (validación de `transfer_reference` y de `document_number`); ERR-01 lo muestra. |
| 2 | Propuesta pública (`/q/:token`) | Después de «Confirmar aceptación» aparece «Propuesta aceptada…» y, a la vez, «Esta propuesta ya venció…», aunque la vigencia no ha vencido. | `recordings/COM-03/failure.png` (vigencia 30 nov 2026; aceptada el 28 nov 2026). |
| 3 | Nueva solicitud (`/sales/requests/new`) | Los mensajes de validación en rojo no se actualizan al completar el campo; solo se recalculan al volver a guardar. | Grabación de OP-01 (paso 5). |
| 4 | Nuevo alojamiento (`/cms/accommodations/new`) | Escribir la hora en «Check-in»/«Check-out» carácter a carácter (p. ej. «15:00») deja el formulario sin guardar y sin un mensaje visible junto al campo. | Primer intento de CAT-02. |
