/**
 * Audit log domain types.
 *
 * Row shapes mirror `audit.audit_events` column-for-column. The log is append-only: there is
 * deliberately no update or delete shape, because the database rejects both.
 */

/** Mirrors the `audit.audit_event_type` enum. */
export type AuditEventType =
  | 'login_success'
  | 'login_failure'
  | 'logout'
  | 'session_expired'
  | 'user_created'
  | 'user_updated'
  | 'user_activated'
  | 'user_deactivated'
  | 'role_changed'
  | 'password_changed'
  | 'password_reset_forced'
  | 'organization_created'
  | 'account_locked'
  | 'account_unlocked'
  | 'price_overridden'
  | 'product_activated'
  | 'product_deactivated'
  | 'public_listing_published'
  | 'request_received'
  | 'quotation_issued'
  | 'quotation_voided'
  | 'reservation_confirmed'
  | 'reservation_cancelled'
  | 'reservation_status_changed'
  | 'public_taxonomy_changed'
  | 'public_profile_updated'
  | 'public_key_generated'
  | 'public_key_revoked'
  | 'public_source_config_changed'
  | 'traveler_case_lookup'
  | 'blog_article_published'
  | 'blog_article_changes_published'
  | 'blog_article_retired'
  | 'blog_article_deleted'
  | 'blog_source_changed'
  | 'blog_cutover_manifest_changed';

/** Mirrors the `audit.audit_result` enum. */
export type AuditResult = 'success' | 'failure' | 'error';

/** A row of `audit.audit_events`. */
export interface AuditEvent {
  /** bigserial; serialized as a number by PostgREST. */
  id: number;
  organization_id: string;
  /** Null for system-originated events. */
  actor_id: string | null;
  event_type: AuditEventType;
  resource_type: string | null;
  resource_id: string | null;
  result: AuditResult;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

/** Audit event as shown in the admin viewer, with the actor display name resolved. */
export interface AuditLogEntry extends AuditEvent {
  actor_name: string | null;
}

/** Query contract for the audit log viewer. Tenant scope comes from the JWT, never a filter. */
export interface AuditEventFilter {
  eventType?: AuditEventType;
  actorId?: string;
  /** Inclusive lower bound, ISO 8601. */
  from?: string;
  /** Inclusive upper bound, ISO 8601. */
  to?: string;
  limit?: number;
  offset?: number;
}

/** Default and maximum page sizes defined by the API contract. */
export const AUDIT_PAGE_SIZE_DEFAULT = 50;
export const AUDIT_PAGE_SIZE_MAX = 200;

/**
 * Spanish labels for every value of `audit.audit_event_type`, including the ones added by
 * later migrations that the `AuditEventType` union does not list yet. Presentation only:
 * filters still send the raw enum value.
 */
export const AUDIT_EVENT_TYPE_LABELS: Readonly<Record<string, string>> = {
  login_success: 'Inicio de sesión',
  login_failure: 'Intento fallido de inicio de sesión',
  logout: 'Cierre de sesión',
  session_expired: 'Sesión expirada',
  user_created: 'Usuario creado',
  user_updated: 'Usuario actualizado',
  user_activated: 'Usuario activado',
  user_deactivated: 'Usuario desactivado',
  role_changed: 'Cambio de rol',
  password_changed: 'Contraseña cambiada',
  password_reset_forced: 'Contraseña temporal forzada',
  organization_created: 'Organización creada',
  account_locked: 'Cuenta bloqueada',
  account_unlocked: 'Cuenta desbloqueada',
  price_overridden: 'Modificación de precio',
  product_activated: 'Producto activado',
  product_deactivated: 'Producto desactivado',
  public_listing_published: 'Ficha pública publicada',
  public_listing_unpublished: 'Ficha pública retirada',
  public_listing_sold_out_changed: 'Disponibilidad de ficha pública cambiada',
  public_image_replaced: 'Imagen pública reemplazada',
  public_cutover_completed: 'Publicación del sitio completada',
  customer_updated: 'Cliente actualizado',
  customer_anonymized: 'Cliente anonimizado',
  request_received: 'Solicitud recibida',
  request_assigned: 'Solicitud asignada',
  request_status_changed: 'Cambio de estado de solicitud',
  pre_reservation_created: 'Pre-reserva creada',
  pre_reservation_assigned: 'Pre-reserva asignada',
  pre_reservation_items_changed: 'Servicios de pre-reserva modificados',
  pre_reservation_status_changed: 'Cambio de estado de pre-reserva',
  pre_reservation_cancelled: 'Pre-reserva cancelada',
  availability_recorded: 'Disponibilidad registrada',
  quotation_created: 'Cotización creada',
  quotation_adjustment_applied: 'Ajuste de cotización aplicado',
  quotation_override_authorized: 'Excepción para cotizar autorizada',
  quotation_issued: 'Cotización emitida',
  quotation_response_recorded: 'Respuesta de cotización registrada',
  quotation_superseded: 'Cotización superada por nueva versión',
  quotation_expired: 'Cotización expirada',
  quotation_voided: 'Cotización anulada',
  reservation_confirmed: 'Reserva confirmada',
  reservation_cancelled: 'Cancelación de reserva',
  reservation_status_changed: 'Cambio de estado de reserva',
  reservation_version_created: 'Nueva versión de reserva',
  reservation_payment_recorded: 'Abono registrado',
  reservation_item_reassigned: 'Proveedor reasignado',
  reservation_provider_notified: 'Orden enviada al proveedor',
  reservation_voucher_voided: 'Voucher anulado',
  public_taxonomy_changed: 'Categoría, tipo o amenidad pública',
  public_profile_updated: 'Perfil público actualizado',
  public_key_generated: 'Clave pública generada',
  public_key_revoked: 'Clave pública revocada',
  public_source_config_changed: 'Fuente del sitio público',
  traveler_case_lookup: 'Consulta de etapa por el viajero',
  blog_article_published: 'Artículo publicado',
  blog_article_changes_published: 'Cambios de artículo publicados',
  blog_article_retired: 'Artículo retirado',
  blog_article_deleted: 'Borrador de artículo eliminado',
  blog_source_changed: 'Fuente del blog',
  blog_cutover_manifest_changed: 'Manifiesto de migración del blog',
};

export const AUDIT_RESULT_LABELS: Readonly<Record<AuditResult, string>> = {
  success: 'Correcto',
  failure: 'Rechazado',
  error: 'Error',
};

/** What kind of record an event touched (`resource_type`). */
export const AUDIT_RESOURCE_TYPE_LABELS: Readonly<Record<string, string>> = {
  user_profile: 'Usuario',
  organization: 'Organización',
  customer: 'Cliente',
  customer_request: 'Solicitud',
  pre_reservation: 'Pre-reserva',
  pre_reservation_item: 'Servicio de pre-reserva',
  quotation_version: 'Cotización',
  reservation_family: 'Reserva',
  reservation_version: 'Versión de reserva',
  reservation_item: 'Servicio de reserva',
  product: 'Producto',
  public_listing: 'Ficha pública',
  public_site: 'Sitio público',
  public_profile: 'Perfil público',
  public_image: 'Imagen pública',
  public_category: 'Categoría pública',
  public_taxonomy_value: 'Tipo o amenidad pública',
  public_access_key: 'Clave pública',
  public_blog_source: 'Fuente del blog',
  blog_article: 'Artículo del blog',
};

/** Label for any audit enum value; an unknown value is shown as-is rather than hidden. */
export function auditLabel(labels: Readonly<Record<string, string>>, value: string | null): string {
  if (!value) {
    return '—';
  }
  return labels[value] ?? value;
}
