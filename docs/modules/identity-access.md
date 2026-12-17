# Identity & Access (001-auth-tenant-access)

Module that authenticates internal collaborators, isolates every row by organization,
enforces hierarchical RBAC, and records an immutable security audit trail.

**Spec**: `specs/001-auth-tenant-access/`
**ADRs**: `docs/adr/0001-signal-forms-over-reactive-forms.md`,
`docs/adr/0002-jwt-app-role-claim.md`,
`docs/adr/0003-server-side-credential-and-lockout-enforcement.md`

## What lives where

| Concern | Location |
| --- | --- |
| Schema, RLS, Auth Hooks, RPCs | `supabase/migrations/` |
| Public agency onboarding | `supabase/functions/register-agency/` |
| SQL verification (RLS, US1, US3, US4, US5, perf) | `supabase/tests/` |
| Session, guards, identity | `src/app/core/auth/` |
| Audit query surface | `src/app/core/audit/` |
| Login / register / change-password | `src/app/features/auth/` |
| Collaborator admin UI | `src/app/features/users/` |
| Audit viewer | `src/app/features/audit/` |
| Shared banners and spinners | `src/app/shared/components/` |

## Security invariants (do not regress)

- Application role travels in the JWT claim `app_role`, never in `role` (ADR-0002).
- Row Level Security is the authorization boundary. Angular guards only decide what to render.
- Passwords are hashed and stored by Supabase Auth (`auth.users.encrypted_password`). The
  browser never persists them. `change_password` and collaborator provisioning hash with
  bcrypt in PostgreSQL using the same column (ADR-0003, FR-007).
- `register_agency` is executable only by `service_role`. The public form calls the Edge
  Function, which creates the auth user, invokes the RPC, and deletes the auth user if the
  RPC fails.
- `must_change_password` is not self-writable. Only `change_password` and
  `complete_password_recovery` clear it for a collaborator; the founding admin is created with
  the flag already false.
- The panel never calls `auth.updateUser({ password })`: it would bypass the rules above.
  Password recovery goes through `complete_password_recovery` (075), and it never lifts a
  live lock.
- Audit rows cannot be updated, deleted or truncated. Appends go through `audit.log_event`.
- The service role key is never referenced from `src/`. Environment files hold the public
  anon key only.

## Recuperación de contraseña (075)

Flujo «¿Olvidaste tu contraseña?», enlazado desde `/login`:

1. `/forgot-password` llama a `resetPasswordForEmail` con `redirectTo = <origen>/reset-password`.
   La respuesta es siempre la misma, exista o no la cuenta (no permite enumerar correos).
   Solo el límite de envíos (429) tiene un mensaje propio.
2. El correo (`supabase/templates/recovery.html`, en español) trae
   `/reset-password?token_hash=…&type=recovery`. La pantalla lo verifica con `verifyOtp` y
   lo borra de la barra de direcciones. También acepta `?code=…`, el enlace de la plantilla
   por defecto de Supabase, que solo funciona en el mismo navegador que pidió el correo.
3. Mientras la recuperación está pendiente (`AuthService.recoveryPending`, con respaldo en
   sessionStorage), `authGuard` devuelve cualquier ruta del panel a `/reset-password`.
4. La nueva contraseña se guarda con la RPC `complete_password_recovery`, que:
   - exige una sesión abierta desde el correo (`amr` con método `otp`/`recovery` de hace
     menos de 1 hora); si no, responde `RECOVERY_LINK_INVALID`;
   - exige una cuenta activa (`ACCOUNT_INACTIVE`) y aplica las mismas reglas de longitud
     que `change_password` (`WEAK_PASSWORD`);
   - limpia `must_change_password`, cierra las demás sesiones y audita `password_reset`;
   - **no levanta un bloqueo vigente**: el contador y `locked_until` se quedan hasta que
     expire. Un bloqueo ya vencido sí se limpia. Si el bloqueo sigue, el login lo avisa con
     `?reason=password-reset-locked`.
5. Después se cierra la sesión de recuperación y se vuelve a `/login?reason=password-reset`.

Prueba SQL: `supabase/tests/password_recovery_test.sql`.

### Configuración en el proyecto Supabase de producción

`supabase/config.toml` solo aplica en local. En el dashboard del proyecto:

- **Authentication → URL Configuration**: *Site URL* `https://app.cartagenatailoredtravel.com`
  y, en *Redirect URLs*, `https://app.cartagenatailoredtravel.com/reset-password`.
- **Authentication → Emails → Reset Password**: asunto «Restablece tu contraseña de CTTAdmin»
  y, como cuerpo, el contenido de `supabase/templates/recovery.html`.
- **Authentication → Emails → SMTP Settings**: un SMTP propio. El servicio de correo
  incluido en Supabase solo envía a miembros del equipo del proyecto y con un límite muy bajo.

## Public access keys (016)

A public access key is a **limited credential**, not a login: it only lets a showcase read one
agency's published profile and catalog and submit traveler requests for that agency
(`get_public_site_by_key`, `submit_public_request_by_key`). It never reaches the panel, RLS-protected
tables or internal data.

- Administrator-only: generate, regenerate, revoke and list (`require_tenant_admin`); operators and
  agents get `FORBIDDEN`, and RLS hides `public_access_keys` from them.
- Stored as a SHA-256 fingerprint; the clear key is returned once. Rotation keeps the previous key
  for 7 days; revocation is immediate. `public_key_generated` / `public_key_revoked` audit events
  carry the actor and key id only.
- Every denial is the identical `PUBLIC_ACCESS_UNAVAILABLE`, including for inactive agencies.
- The legacy organization-identifier access exists only for an agency migrating an existing site
  (CTT) and closes at `organization_identifier_until` or when an admin ends it.

## Local commands

```bash
npm install
npm start                          # Angular on http://127.0.0.1:4200
./supabase/tests/run-sql-tests.sh  # PostgreSQL 17 harness (Docker)
npm test && npm run lint && npm run format:check && npm run build
```

Public routes: `/login`, `/register`. Mandatory password change is `/change-password`
and has no sidebar. Everything else requires a session with `organization_id` and
`app_role` in the access token and renders inside the admin shell.

## Admin layout (010)

| Path | Who | Screen |
| --- | --- | --- |
| `/dashboard` | any collaborator | Greeting; indicators come later |
| `/sales/requests` | any collaborator | Request inbox |
| `/sales/requests/new` | any collaborator | Assisted request intake |
| `/sales/requests/:id` | any collaborator | Request detail |
| `/sales/customers` | any collaborator | Customer directory |
| `/sales/customers/:id` | any collaborator | Customer profile |
| `/sales/pre-reservations` | any collaborator | Pre-reservation list |
| `/sales/pre-reservations/new` | any collaborator | Pre-reservation create (from a request) |
| `/sales/pre-reservations/:id` | any collaborator | Pre-reservation detail |
| `/sales/verification` | operator and above | Availability verification queue |
| `/sales/quotations` | agent and above | Quotation list |
| `/sales/quotations/new` | agent and above | Quotation draft create (`?preReservationId=`) |
| `/sales/quotations/:versionId` | agent and above | Quotation detail / editor |
| `/sales/reservations` | agent and above | Reservation list |
| `/sales/reservations/new` | agent and above | Reservation confirm (`?quotationVersionId=`) |
| `/sales/reservations/:id` | agent and above | Reservation detail: lifecycle, voucher, service orders |
| `/q/:token` | public, no session | Client quotation view, outside the shell |
| `/settings/users` | admin | Collaborator list (`?q&page&role&status`) |
| `/settings/roles` | admin | Read-only role matrix |
| `/settings/audit` | admin | Audit log |
| `/change-password` | session | No sidebar |

`/users` and `/audit` redirect to the settings paths. Last access on the user list is the
latest `login_success` in `audit.audit_events`, not a new column. `/q/:token` (quotation
proposals, feature 005) is public like `/login`: no session, no sidebar, no `authGuard`;
it renders outside the admin shell. `/sales/reservations` (reservations, feature 006) is
agent-and-above inside the shell, under Comercial / Reservas (`minRole: 'agent'`).

## Onboarding flow (US5)

1. `RegisterComponent` posts `{ agency_name, full_name, email, password }` to
   `register-agency`.
2. The Edge Function creates the user via the Admin API (`email_confirm: true`).
3. It calls `public.register_agency(p_agency_name, p_admin_user_id, p_full_name, p_email)`.
4. On RPC failure it deletes the auth user and returns `EMAIL_ALREADY_EXISTS`,
   `AGENCY_SLUG_EXISTS`, `VALIDATION_ERROR` or `REGISTRATION_FAILED`.
5. On success it signs the founder in (so `custom_access_token_hook` injects claims and
   `password_verification_hook` records `login_success`) and returns the session.
6. `AuthService.registerAgency` installs that session and navigates to `/dashboard`.

## Control global de funcionalidades (074)

El alta es pública para quien funda una agencia. El navegador llama a la Edge Function
y solo el servidor tiene permiso de ejecutar la RPC de alta. Los roles `admin`,
`operator` y `agent` pertenecen a una agencia. La gestión de una decisión global
se realiza en Supabase con permisos de operador del proyecto.

### Modelo y evaluación

La migración `074_global_feature_flags.sql` crea `public.feature_flags`. Cada fila
tiene un UUID, una `key` única en snake_case, `name`, `description`, un booleano
`enabled` y marcas `created_at` y `updated_at` con zona horaria. `updated_by`
apunta al UUID de Auth del actor cuando existe un contexto de Supabase Auth. Es nulo al
crear la flag o si se elimina esa cuenta. Se siembra `agency_registration = true`.

1. Login y registro observan la clave con `FeatureFlagsService.watch`. El navegador
   consulta `feature_enabled(p_key)` al abrir la pantalla, cada 30 segundos, al
   recuperar el foco y al recibir un evento de desconexión. El estado vive en la
   pantalla. Una clave ausente, una respuesta fallida o una consulta de más de cinco
   segundos cierran el registro. El acceso directo y el envío vuelven a consultar.
2. La Edge Function consulta esa misma RPC antes de crear la cuenta en Auth.
3. Un trigger `BEFORE INSERT` en `organizations` verifica la fila habilitada y toma
   un bloqueo compartido hasta el commit. Una desactivación concurrente espera a
   un alta ya admitida o se confirma primero e impide el alta. El control cubre
   también inserciones directas de procesos con permisos de escritura.
4. Si la desactivación ocurre después del alta provisional en Auth, la Edge Function
   ejecuta la compensación existente y responde HTTP 503 con
   `AGENCY_REGISTRATION_UNAVAILABLE`. Un fallo al consultar la flag al inicio devuelve
   el mismo código. La interfaz ofrece volver al login y mantiene el acceso de los
   colaboradores a las agencias existentes.

### Operar el interruptor en Supabase

En **Supabase → Table Editor → public.feature_flags**, abrir la fila con
`key = agency_registration`, cambiar `enabled` y guardar. También se puede usar
el SQL Editor con un rol privilegiado:

```sql
UPDATE public.feature_flags SET enabled = false WHERE key = 'agency_registration';
```

Usar `true` para reactivar. El trigger mantiene la fecha de modificación.
Una operación de consola sin identidad de Supabase Auth deja `updated_by` nulo.
RLS y los privilegios de tabla bloquean las escrituras desde el cliente para todos
los roles del CMS. La RPC pública devuelve únicamente el booleano solicitado.

### Incorporar otra funcionalidad

Por ejemplo, para controlar una futura exportación de informes, añadir la fila
en una nueva migración. El valor inicial debe corresponder al comportamiento
que se desea conservar.

```sql
INSERT INTO public.feature_flags (key, name, description, enabled)
VALUES ('report_export', 'Exportar informes', 'Permite descargar informes del CMS.', true);
```

La fila se administra en Supabase. Usar
`FeatureFlagsService.watch('report_export')` en el elemento que inicia la exportación
y, si tiene ruta propia, añadir `featureGuard('report_export', '/reports')`.
En la operación del servidor, conservar el permiso de informes y exigir también
`public.feature_enabled('report_export')` antes de entregar el archivo. Para
escrituras que deban ordenarse con el cambio de estado, bloquear la fila de la flag
en la transacción, como hace el trigger de alta. Cubrir los dos estados y los
permisos de la nueva operación en pruebas.

### Instalación y reversión técnica

Aplicar la migración antes de actualizar la Edge Function y el panel. Los cambios
posteriores del interruptor se aplican en la base de datos. Para retirar la
infraestructura, conservar primero los valores y responsables que se quieran
archivar, restaurar las versiones anteriores del panel y la Edge Function y,
cuando ya no haya consumidores, retirar en una migración transaccional el trigger
`check_agency_registration` de `organizations`, su función, `feature_enabled`, la tabla y finalmente `stamp_feature_flag`. Borrar una
fila activa cierra la funcionalidad. Mantener la fila permite reactivarla.

Las pruebas de este flujo se ejecutan con `npm test -- --watch=false`,
`npx --no-install vitest run supabase/tests/register-agency.spec.ts` y
`bash supabase/tests/run-sql-tests.sh supabase/tests/global_feature_flags_test.sql supabase/tests/us5_register_agency_test.sql`.
