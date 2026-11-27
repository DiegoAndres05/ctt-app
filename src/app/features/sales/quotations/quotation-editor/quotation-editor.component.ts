import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { form, FormField, required, submit, validate } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { hasRoleAtLeast } from '../../../../core/auth/models/user.model';
import { AuthService } from '../../../../core/auth/services/auth.service';
import type { ChargeType } from '../../../../core/catalog/models/pricing.model';
import { customerDisplayName } from '../../../../core/customers/models/customer.model';
import { toAppError, type AppError } from '../../../../core/error/error-handler';
import {
  PRE_RESERVATION_STATUS_LABELS,
  type PreReservationListRow,
} from '../../../../core/pre-reservations/models/pre-reservation.model';
import { PreReservationService } from '../../../../core/pre-reservations/services/pre-reservation.service';
import {
  QUOTATION_ADJUSTMENT_DIRECTION_LABELS,
  QUOTATION_ADJUSTMENT_KIND_LABELS,
  QUOTATION_STATUS_LABELS,
  type QuotationAdjustment,
  type QuotationAdjustmentDirection,
  type QuotationAdjustmentKind,
  type QuotationBreakdown,
  type QuotationDetail,
  type QuotationLine,
  type QuotationListRow,
  type QuotationResponseKind,
  type QuotationStatus,
} from '../../../../core/quotations/models/quotation.model';
import {
  QuotationService,
  readQuotationToken,
} from '../../../../core/quotations/services/quotation.service';
import { ReservationService } from '../../../../core/reservations/services/reservation.service';
import {
  publicQuotationUrl,
  quotationShareMessage,
} from '../../../../core/quotations/quotation-delivery';
import { ActionMenuComponent } from '../../../../shared/components/action-menu/action-menu.component';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ConfirmService } from '../../../../shared/components/confirm-dialog/confirm.service';
import { DrawerComponent } from '../../../../shared/components/drawer/drawer.component';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { buildCaseTrail, liveQuotations, type CaseNode } from '../../shared/case-trail';
import { CaseTrailService, type CaseCustomer } from '../../shared/case-trail.service';
import { CaseTimelineComponent } from '../../shared/case-timeline.component';
import { quotationPrimaryAction } from '../../shared/primary-action';
import { QuotationDeliveryDialogComponent } from './quotation-delivery-dialog.component';
import {
  LIST_SEARCH_DEBOUNCE_MS,
  debounce,
} from '../../../../shared/components/data-table/list-query';
import { AlertComponent } from '../../../../shared/components/alert/alert.component';
import { SpinnerComponent } from '../../../../shared/components/spinner/spinner.component';
import type { UnsavedChangesHost } from '../../../../shared/components/unsaved-changes.guard';
import { BackLinkComponent } from '../../../../shared/components/back-link/back-link.component';
import { formatCalendarDay, AppDatePipe } from '../../../../shared/format/dates';
import { MoneyPipe, formatMoney } from '../../../../shared/format/money';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import {
  CHARGE_TYPE_LABELS,
  chargeBasisLabel,
  formatQuantity,
} from '../../../../shared/format/labels';

/**
 * A breakdown line: the RPC identifies the row as `line_id`, the detail read as `id`.
 * The UI needs whichever one the loaded source carries to target `set_quotation_line_tax`.
 */
type BreakdownLine = QuotationLine & { line_id?: string };

type Phase = 'loading' | 'creating' | 'picker' | 'editor' | 'failed';

/** Copy of contracts §7 for a validity the server rejects with either cap error. */
const VALIDITY_CAP_COPY = 'La vigencia no puede pasar de la retención ni de 30 días.';

/**
 * Statuses whose proposal already reached the customer (contracts §4): only these admit
 * the WhatsApp copy and the public link.
 */
const DELIVERED_STATUSES: readonly QuotationStatus[] = [
  'issued',
  'accepted',
  'rejected',
  'expired',
];

/** Success copy after «Registrar respuesta», plus the FR-011 version hint. */
const RESPONSE_NOTICES: Record<QuotationResponseKind, string> = {
  accepted: 'Respuesta registrada: la cotización quedó aceptada.',
  rejected: 'Respuesta registrada: la cotización quedó rechazada.',
  changes_requested:
    'Se registró «Requiere modificaciones». Cree una versión nueva para atender los cambios.',
};

/** Choices of the «Registrar respuesta» panel, same three answers as before. */
const RESPONSE_OPTIONS: readonly { kind: QuotationResponseKind; label: string; hint: string }[] = [
  {
    kind: 'accepted',
    label: 'Aceptada',
    hint: 'La cotización queda aceptada y lista para reservar.',
  },
  { kind: 'rejected', label: 'Rechazada', hint: 'La cotización queda rechazada.' },
  {
    kind: 'changes_requested',
    label: 'Requiere modificaciones',
    hint: 'Después crea una versión nueva para atender los cambios.',
  },
];

const EMPTY_ADJUSTMENT = {
  label: '',
  direction: 'discount' as QuotationAdjustmentDirection,
  kind: 'percent' as QuotationAdjustmentKind,
  value: 0,
  target: '',
};

/**
 * Draft editor and detail screen for one quotation (US1 + US2).
 *
 * Reachable as `quotations/new` (pick a quotable pre-reservation, or create the draft
 * straight away from `?preReservationId=`), as `quotations/:versionId`, and later as the
 * target of the US4 response/version actions. Every amount on screen comes from the
 * server: `recalculate` and the other RPCs return the persisted breakdown and this
 * component never sums or multiplies one (FR-002). `unsavedChangesGuard` only fires while
 * the version is a `draft`.
 */
@Component({
  selector: 'app-quotation-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActionMenuComponent,
    BackLinkComponent,
    CaseTimelineComponent,
    ConfirmDialogComponent,
    DrawerComponent,
    FormField,
    PageHeaderComponent,
    QuotationDeliveryDialogComponent,
    RouterLink,
    AlertComponent,
    SpinnerComponent,
    AppDatePipe,
    MoneyPipe,
    StatusBadgeComponent,
  ],
  template: `
    <div class="stack">
      @if (phase() === 'loading') {
        <app-back-link to="/sales/quotations" label="Volver a cotizaciones" />
        <app-spinner label="Cargando cotización…" />
      } @else if (phase() === 'creating') {
        <app-back-link to="/sales/quotations" label="Volver a cotizaciones" />
        <app-spinner label="Creando borrador…" />
      } @else if (detail(); as current) {
        <app-page-header
          eyebrow="Cotización"
          [title]="current.reference ?? 'Cotización sin emitir'"
          backTo="/sales/quotations"
          backLabel="Volver a cotizaciones"
        >
          <app-status-badge pageBadges domain="quotation" [status]="current.status" />
          <p pageMeta class="meta-line">
            <span>Versión {{ current.version_number }}</span>
            @if (breakdown(); as prices) {
              <span class="num">{{ prices.total | money: prices.currency }}</span>
            }
            @if (current.valid_until) {
              <span>Vigente hasta {{ current.valid_until | appDate: 'datetime' }}</span>
            }
            @if (customer(); as person) {
              <span>
                Cliente: <a [routerLink]="['/sales/customers', person.id]">{{ person.name }}</a>
              </span>
            }
          </p>
          <div pageActions class="page-actions">
            @if (primary(); as action) {
              @switch (action.id) {
                @case ('quotation.issue') {
                  <button
                    class="primary"
                    type="submit"
                    form="issue-form"
                    [disabled]="saving()"
                    [attr.aria-busy]="saving() ? 'true' : null"
                  >
                    {{ saving() ? 'Emitiendo…' : action.label }}
                  </button>
                }
                @case ('quotation.record-response') {
                  <button
                    class="primary"
                    type="button"
                    [disabled]="saving()"
                    (click)="openResponse()"
                  >
                    {{ action.label }}
                  </button>
                }
                @case ('quotation.view-reservation') {
                  <a
                    class="primary button-link"
                    [routerLink]="['/sales/reservations', linkedReservation()?.version_id]"
                  >
                    {{ action.label }}
                  </a>
                }
                @case ('quotation.confirm-reservation') {
                  <a
                    class="primary button-link"
                    [routerLink]="['/sales/reservations/new']"
                    [queryParams]="{ quotationVersionId: current.id }"
                  >
                    {{ action.label }}
                  </a>
                }
              }
            }
          </div>
          @if (hasMenu()) {
            <app-action-menu pageActions>
              @if (isDelivered() && publicLink()) {
                <button
                  type="button"
                  class="menu-item"
                  [disabled]="saving()"
                  (click)="onCopyWhatsApp()"
                >
                  Copiar para WhatsApp
                </button>
              }
              @if (isDelivered()) {
                <button type="button" class="menu-item" (click)="onPrint()">Imprimir</button>
              }
              @if (canCreateVersion()) {
                <button
                  type="button"
                  class="menu-item"
                  [disabled]="saving()"
                  (click)="onCreateVersion()"
                >
                  Crear nueva versión…
                </button>
              }
              @if (isAdmin()) {
                <div class="menu-separator" role="separator"></div>
                <a class="menu-item" routerLink="/settings/quotation-terms">
                  Plantilla de condiciones
                </a>
              }
            </app-action-menu>
          }
          @if (trail().length > 0) {
            <app-case-timeline pageTimeline [nodes]="trail()" />
          }
        </app-page-header>

        @if (errorMessage(); as message) {
          @if (!voidDialogOpen() && !responseOpen()) {
            <app-alert kind="error">{{ message }}</app-alert>
          }
        }
        @if (current.status === 'superseded') {
          <app-alert kind="info">
            Superada por nueva versión. Esta versión ya no admite respuestas ni cambios.
          </app-alert>
        }

        <section class="section">
          <h2>Desglose</h2>

          @if (breakdown(); as prices) {
            <dl class="totals">
              <div>
                <dt>Subtotal</dt>
                <dd class="num">{{ prices.subtotal | money: prices.currency }}</dd>
              </div>
              <div>
                <dt>Impuestos</dt>
                <dd class="num">{{ prices.tax_total | money: prices.currency }}</dd>
              </div>
              <div>
                <dt>Ajustes</dt>
                <dd class="num">{{ prices.adjustment_total | money: prices.currency }}</dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd class="num">{{ prices.total | money: prices.currency }}</dd>
              </div>
            </dl>
          }

          @if (pendingCurrencies().length > 0) {
            <fieldset class="plain">
              <legend>Tasa de cambio</legend>
              <p class="hint">Falta la tasa de cambio para emitir.</p>
              @for (currency of pendingCurrencies(); track currency) {
                <label [attr.for]="'rate-' + currency">Tasa de cambio ({{ currency }})</label>
                <div class="rate-row">
                  <input
                    [id]="'rate-' + currency"
                    type="number"
                    min="0"
                    step="0.000001"
                    [value]="rateDraft()[currency] ?? ''"
                    (input)="onRateInput(currency, $event)"
                  />
                  <button type="button" (click)="saveRate(currency)" [disabled]="saving()">
                    Guardar tasa
                  </button>
                </div>
              }
            </fieldset>
          }

          <div class="table-wrap">
            <table class="data">
              <thead>
                <tr>
                  <th>Servicio</th>
                  <th>Fechas</th>
                  <th>Tipo de cobro</th>
                  <th class="num">Precio unitario</th>
                  <th class="num">Base</th>
                  <th class="num">Impuesto (%)</th>
                  <th class="num">Ajuste</th>
                  <th class="num">Total</th>
                </tr>
              </thead>
              <tbody>
                @for (line of lines(); track lineId(line)) {
                  <tr>
                    <td>
                      {{ line.item_label }}
                      <span class="muted">{{ linePax(line) }}</span>
                    </td>
                    <td>{{ lineDates(line) }}</td>
                    <td>
                      {{ chargeLabel(line.charge_type) }}
                      <span class="muted">{{ basisLabel(line) }}</span>
                    </td>
                    <td class="num">{{ line.unit_price | money: current.currency }}</td>
                    <td class="num">{{ line.line_base | money: current.currency }}</td>
                    <td class="num">
                      @if (isDraft()) {
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          [value]="line.tax_rate"
                          (change)="onTaxChange(line, $event)"
                          [disabled]="saving()"
                          [attr.aria-label]="'Impuesto (%) de ' + line.item_label"
                        />
                      } @else {
                        {{ line.tax_rate }}
                      }
                    </td>
                    <td class="num">{{ line.line_adjustment | money: current.currency }}</td>
                    <td class="num">{{ line.line_total | money: current.currency }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <p class="hint">
            Los importes los calcula el sistema a partir de las tarifas; esta pantalla solo los
            muestra.
          </p>
          @if (isDraft()) {
            <div class="actions">
              <button type="button" (click)="onRecalculate()" [disabled]="saving()">
                Recalcular
              </button>
            </div>
          }
        </section>

        <section class="section">
          <h2>Ajustes</h2>
          @if (adjustments().length === 0) {
            <p class="notice">Todavía no hay ajustes.</p>
          } @else {
            <div class="table-wrap">
              <table class="data">
                <thead>
                  <tr>
                    <th>Etiqueta</th>
                    <th>Alcance</th>
                    <th>Dirección</th>
                    <th>Tipo</th>
                    <th class="num">Valor</th>
                    <th><span class="visually-hidden">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (adjustment of adjustments(); track adjustment.id) {
                    <tr>
                      <td>{{ adjustment.label }}</td>
                      <td>{{ scopeLabel(adjustment) }}</td>
                      <td>{{ directionLabel(adjustment.direction) }}</td>
                      <td>{{ kindLabel(adjustment.kind) }}</td>
                      <td class="num">{{ valueLabel(adjustment) }}</td>
                      <td>
                        @if (isDraft()) {
                          <button
                            type="button"
                            class="link danger"
                            (click)="onDeleteAdjustment(adjustment)"
                            [disabled]="saving()"
                          >
                            Eliminar
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          @if (isDraft()) {
            <form (submit)="onSaveAdjustment($event)" novalidate>
              <h3>Nuevo ajuste</h3>

              <div class="form-grid">
                <div class="field req span-all">
                  <label for="adjustment-label">Etiqueta</label>
                  <input
                    id="adjustment-label"
                    type="text"
                    placeholder="Ej.: Descuento cliente frecuente"
                    [formField]="adjustmentForm.label"
                  />
                  @if (adjustmentForm.label().touched() && adjustmentForm.label().invalid()) {
                    <p class="field-error">El ajuste necesita una etiqueta.</p>
                  }
                </div>
                <div class="field">
                  <label for="adjustment-direction">Dirección</label>
                  <select id="adjustment-direction" [formField]="adjustmentForm.direction">
                    <option value="discount">Descuento</option>
                    <option value="surcharge">Suplemento</option>
                  </select>
                </div>
                <div class="field">
                  <label for="adjustment-kind">Tipo</label>
                  <select id="adjustment-kind" [formField]="adjustmentForm.kind">
                    <option value="percent">Porcentaje</option>
                    <option value="amount">Monto fijo</option>
                  </select>
                </div>
                <div class="field req">
                  <label for="adjustment-value">Valor</label>
                  <input
                    id="adjustment-value"
                    type="number"
                    step="0.01"
                    [formField]="adjustmentForm.value"
                  />
                  @if (adjustmentForm.value().touched() && adjustmentForm.value().invalid()) {
                    <p class="field-error">El valor debe ser mayor que cero.</p>
                  }
                </div>
                <div class="field">
                  <label for="adjustment-target">Aplicar a</label>
                  <select id="adjustment-target" [formField]="adjustmentForm.target">
                    <option value="">Toda la cotización</option>
                    @for (line of lines(); track lineId(line)) {
                      <option [value]="line.pre_reservation_item_id">{{ line.item_label }}</option>
                    }
                  </select>
                </div>
              </div>
              <p class="hint">
                Un agente ajusta hasta un 15 % acumulado; por encima el ajuste lo autoriza un
                administrador.
              </p>

              <div class="form-actions">
                <button type="submit" [disabled]="saving()">Agregar ajuste</button>
              </div>
            </form>
          }
        </section>

        <section class="section">
          <h2>Textos de la propuesta</h2>
          @if (isDraft()) {
            <form (submit)="onSaveTexts($event)" novalidate>
              <div class="form-grid two">
                <div class="field">
                  <label for="inclusions">Inclusiones</label>
                  <textarea id="inclusions" rows="4" [formField]="textsForm.inclusions"></textarea>
                </div>
                <div class="field">
                  <label for="exclusions">Exclusiones</label>
                  <textarea id="exclusions" rows="4" [formField]="textsForm.exclusions"></textarea>
                </div>
              </div>

              <div class="internal-note field">
                <p class="internal-tag" id="notes-scope">Solo equipo · no se envía al cliente</p>
                <label for="notes">Notas internas</label>
                <textarea
                  id="notes"
                  rows="3"
                  aria-describedby="notes-scope"
                  [formField]="textsForm.notes"
                ></textarea>
              </div>

              <div class="form-actions">
                <button type="submit" [disabled]="saving()">Guardar textos</button>
              </div>
            </form>
          } @else {
            <h3>Inclusiones</h3>
            <p>{{ current.inclusions || '—' }}</p>
            <h3>Exclusiones</h3>
            <p>{{ current.exclusions || '—' }}</p>
            @if (current.commercial_notes) {
              <div class="internal-note">
                <p class="internal-tag">Solo equipo · no se envía al cliente</p>
                <h3>Notas internas</h3>
                <p>{{ current.commercial_notes }}</p>
              </div>
            }
          }
        </section>

        <section class="section">
          <h2>Condiciones y vigencia</h2>
          @if (isDraft()) {
            <form id="issue-form" (submit)="onIssue($event)" novalidate>
              <label class="req" for="terms">Condiciones de la propuesta</label>
              <textarea id="terms" rows="5" [formField]="termsForm.terms"></textarea>
              @if (termsForm.terms().touched() && termsForm.terms().invalid()) {
                <p class="field-error">Faltan las condiciones de la propuesta.</p>
              }

              <label for="valid-until">Vigencia</label>
              <input id="valid-until" type="datetime-local" [formField]="termsForm.validUntil" />
              <p class="hint">
                Déjala vacía para la vigencia por defecto (48 horas). Nunca pasa de la retención de
                la pre-reserva ni de 30 días.
              </p>
              <p class="hint">
                Al emitir se guardan las condiciones y la vigencia; después se abre la entrega con
                el enlace para el cliente.
              </p>
            </form>
          } @else {
            <p>Condiciones: {{ current.terms || '—' }}</p>
            <p>Vigencia: {{ current.valid_until | appDate: 'datetime' }}</p>
            @if (publicLink(); as link) {
              <p class="public-link">
                Enlace público:
                <a [href]="link" target="_blank" rel="noopener noreferrer">{{ link }}</a>
              </p>
            }
          }
        </section>

        @if (isDelivered()) {
          <section class="section">
            <h2>Entrega al cliente</h2>
            <p class="hint">
              El mensaje de WhatsApp incluye la referencia, el itinerario, el total emitido y el
              enlace a la propuesta.
            </p>
            @if (publicLink()) {
              <div class="actions">
                <button type="button" (click)="openDelivery()" [disabled]="saving()">
                  Enviar al cliente…
                </button>
                <button type="button" (click)="onCopyWhatsApp()" [disabled]="saving()">
                  Copiar para WhatsApp
                </button>
              </div>
            } @else {
              <app-alert kind="warning">
                Por seguridad, el enlace de la propuesta solo se muestra una vez, al emitirla. Si no
                lo guardaste, anula esta cotización y emite una versión nueva para obtener otro.
              </app-alert>
            }
          </section>
        }

        @if (isAdmin() && canVoid()) {
          <section class="section danger-zone" aria-labelledby="quotation-danger-title">
            <h2 id="quotation-danger-title">Zona de peligro</h2>
            <div class="danger-row">
              <div>
                <p class="danger-title">Anular cotización</p>
                <p class="hint">
                  El enlace público deja de funcionar. Una cotización aceptada no se anula.
                </p>
              </div>
              <button type="button" class="danger" (click)="openVoid()" [disabled]="saving()">
                Anular cotización…
              </button>
            </div>
          </section>
        }

        <app-confirm-dialog
          [open]="voidDialogOpen()"
          [title]="'¿Anular la cotización ' + (current.reference ?? 'sin emitir') + '?'"
          confirmLabel="Anular cotización"
          cancelLabel="Volver sin anular"
          [busy]="saving()"
          [confirmDisabled]="voidReason().trim().length === 0"
          (confirmed)="onVoid()"
          (dismissed)="voidDialogOpen.set(false)"
        >
          <dl class="facts">
            <div>
              <dt>Estado actual</dt>
              <dd><app-status-badge domain="quotation" [status]="current.status" /></dd>
            </div>
            <div>
              <dt>Versión</dt>
              <dd>{{ current.version_number }}</dd>
            </div>
          </dl>
          @if (errorMessage(); as message) {
            <app-alert kind="error">{{ message }}</app-alert>
          }
          <app-alert kind="warning">
            El enlace público dejará de funcionar para el cliente. No se puede deshacer.
          </app-alert>
          <div class="field">
            <label class="req" for="void-reason">Motivo de la anulación</label>
            <input
              id="void-reason"
              type="text"
              maxlength="500"
              [value]="voidReason()"
              (input)="onVoidReasonInput($event)"
              [disabled]="saving()"
            />
          </div>
        </app-confirm-dialog>

        <app-drawer
          [open]="responseOpen()"
          title="Registrar respuesta del cliente"
          description="Quedará anotado que lo registró el equipo y no el cliente."
          [busy]="saving()"
          (closed)="responseOpen.set(false)"
        >
          @if (errorMessage(); as message) {
            <app-alert kind="error">{{ message }}</app-alert>
          }
          <fieldset class="plain responses">
            <legend>¿Qué respondió el cliente?</legend>
            @for (option of responseOptions; track option.kind) {
              <label class="response-option">
                <input
                  type="radio"
                  name="response-kind"
                  [value]="option.kind"
                  [checked]="responseKind() === option.kind"
                  (change)="responseKind.set(option.kind)"
                />
                <span>
                  <strong>{{ option.label }}</strong>
                  <span class="hint">{{ option.hint }}</span>
                </span>
              </label>
            }
          </fieldset>
          <button
            drawerActions
            type="button"
            (click)="responseOpen.set(false)"
            [disabled]="saving()"
          >
            Volver
          </button>
          <button
            drawerActions
            type="button"
            class="primary"
            [disabled]="saving() || !responseKind()"
            (click)="onConfirmResponse()"
          >
            Registrar respuesta
          </button>
        </app-drawer>

        @if (delivery(); as share) {
          <app-quotation-delivery-dialog
            [open]="true"
            [reference]="current.reference"
            [link]="share.link"
            [message]="share.message"
            (closed)="delivery.set(null)"
          />
        }
      } @else if (phase() === 'failed') {
        <app-back-link to="/sales/quotations" label="Volver a cotizaciones" />
        @if (notFound()) {
          <app-alert kind="error">No encontramos esta cotización.</app-alert>
        } @else if (errorMessage(); as message) {
          <app-alert kind="error">{{ message }}</app-alert>
        }
        <p><a class="button-link" routerLink="/sales/quotations">Ir a cotizaciones</a></p>
      } @else {
        <app-back-link to="/sales/quotations" label="Volver a cotizaciones" />
        <h1>Nueva cotización</h1>
        <p>
          Elige una pre-reserva lista para cotizar. Los importes del borrador se calculan con las
          tarifas vigentes.
        </p>

        @if (errorMessage(); as message) {
          <app-alert kind="error">{{ message }}</app-alert>
        }

        <section class="section">
          <h2>Pre-reserva</h2>

          <label for="candidate-search">Buscar</label>
          <input
            id="candidate-search"
            type="search"
            [value]="candidateQuery()"
            (input)="onCandidateSearch($event)"
            placeholder="Referencia o cliente"
          />

          <label class="req" for="candidate">Pre-reserva cotizable</label>
          <select
            id="candidate"
            [value]="picked()"
            (change)="onCandidateChange($event)"
            aria-describedby="candidate-existing"
          >
            <option value="">Elige…</option>
            @for (row of candidates(); track row.id) {
              <option [value]="row.id">{{ candidateLabel(row) }}</option>
            }
          </select>
          @if (candidatesLoading()) {
            <p class="notice">Buscando pre-reservas…</p>
          } @else if (candidates().length === 0) {
            <p class="notice">
              No hay pre-reservas cotizables todavía. Verifica la disponibilidad en Pre-reservas.
            </p>
          }

          <div id="candidate-existing" aria-live="polite">
            @if (pickedQuotations().length > 0) {
              <app-alert kind="warning">
                Esta pre-reserva ya tiene
                {{ pickedQuotations().length === 1 ? 'una cotización' : 'cotizaciones' }}:
                @for (row of pickedQuotations(); track row.version_id; let last = $last) {
                  <a [routerLink]="['/sales/quotations', row.version_id]">{{
                    quotationLabel(row)
                  }}</a
                  >{{ last ? '.' : ', ' }}
                }
                Revísalas antes de crear otra.
              </app-alert>
            }
          </div>

          <div class="actions">
            <button class="primary" type="button" (click)="onCreateDraft()" [disabled]="!picked()">
              Crear borrador
            </button>
            <a class="button-link" routerLink="/sales/pre-reservations">Ir a pre-reservas</a>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    /* Team-only notes: set apart from the texts the traveler sees in the proposal. */
    .internal-note {
      margin-top: 0.75rem;
      padding: 0.75rem 0.9rem;
      border: 1px dashed var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface-sunken);
    }

    .internal-note h3 {
      margin: 0.25rem 0;
      font-size: 0.9rem;
    }

    .internal-tag {
      margin: 0;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      color: var(--color-text-muted);
    }
    .stack {
      display: grid;
      gap: 0.85rem;
    }

    .table-wrap {
      overflow-x: auto;
    }

    .muted {
      display: block;
      font-size: 0.85rem;
      opacity: 0.8;
    }

    .rate-row {
      display: flex;
      gap: 0.5rem;
      align-items: center;
    }

    .rate-row input {
      max-width: 12rem;
    }

    form {
      display: grid;
      gap: 0.75rem;
    }

    .form-grid.two {
      grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
      max-width: none;
    }

    h3 {
      margin: 0;
    }

    .public-link a {
      overflow-wrap: anywhere;
    }

    .responses {
      display: grid;
      gap: 0.6rem;
    }

    .response-option {
      display: flex;
      gap: 0.6rem;
      align-items: flex-start;
      padding: 0.7rem 0.8rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      font-weight: 400;
      cursor: pointer;
    }

    .response-option:has(input:checked) {
      border-color: var(--color-primary);
      background: var(--color-primary-tint);
    }

    .response-option > span {
      display: grid;
      gap: 0.15rem;
    }
  `,
})
export class QuotationEditorComponent implements UnsavedChangesHost {
  private readonly quotes = inject(QuotationService);
  private readonly preReservations = inject(PreReservationService);
  private readonly reservations = inject(ReservationService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly cases = inject(CaseTrailService);

  /** Bound from `quotations/:versionId`; undefined on `quotations/new`. */
  readonly versionId = input<string | undefined>(undefined);
  /** Bound from `?preReservationId=<uuid>`: the screen creates the draft and rewrites the URL. */
  readonly preReservationId = input<string | undefined>(undefined);

  protected readonly phase = signal<Phase>('loading');
  protected readonly detail = signal<QuotationDetail | null>(null);
  /** Reservation already confirmed from an accepted version; swaps «Confirmar» for «Ver». */
  protected readonly linkedReservation = signal<{ version_id: string; reference: string } | null>(
    null,
  );
  protected readonly reservationChecked = signal(false);
  protected readonly breakdown = signal<QuotationBreakdown | null>(null);
  protected readonly error = signal<AppError | null>(null);
  protected readonly notFound = signal(false);
  protected readonly saving = signal(false);
  protected readonly publicLink = signal<string | null>(null);
  protected readonly voidDialogOpen = signal(false);
  protected readonly responseOpen = signal(false);
  protected readonly responseKind = signal<QuotationResponseKind | null>(null);
  protected readonly responseOptions = RESPONSE_OPTIONS;
  /** Delivery dialog after issuing (B-20): link and WhatsApp text, shown once. */
  protected readonly delivery = signal<{ link: string; message: string } | null>(null);
  protected readonly trail = signal<CaseNode[]>([]);
  protected readonly customer = signal<CaseCustomer | null>(null);
  /** Live quotations of the picked pre-reservation (B-23), to avoid quoting twice. */
  protected readonly pickedQuotations = signal<QuotationListRow[]>([]);

  protected readonly candidates = signal<PreReservationListRow[]>([]);
  protected readonly candidatesLoading = signal(false);
  protected readonly candidateQuery = signal('');
  protected readonly picked = signal('');

  protected readonly textsDraft = signal({ inclusions: '', exclusions: '', notes: '' });
  protected readonly textsForm = form(this.textsDraft);

  protected readonly adjustmentDraft = signal({ ...EMPTY_ADJUSTMENT });
  protected readonly adjustmentForm = form(this.adjustmentDraft, (fields) => {
    required(fields.label, { message: 'El ajuste necesita una etiqueta.' });
    validate(fields.value, ({ value }) =>
      value() > 0 ? undefined : { kind: 'positive', message: 'El valor debe ser mayor que cero.' },
    );
  });

  protected readonly termsDraft = signal({ terms: '', validUntil: '' });
  protected readonly termsForm = form(this.termsDraft, (fields) => {
    required(fields.terms, { message: 'Faltan las condiciones de la propuesta.' });
  });

  protected readonly rateDraft = signal<Record<string, string>>({});
  protected readonly voidReason = signal('');

  /** The server owns every amount: these just paint the persisted breakdown. */
  protected readonly lines = computed<BreakdownLine[]>(
    () => this.breakdown()?.lines ?? this.detail()?.lines ?? [],
  );
  protected readonly adjustments = computed<QuotationAdjustment[]>(
    () => this.detail()?.adjustments ?? [],
  );
  protected readonly isDraft = computed(() => this.detail()?.status === 'draft');
  protected readonly isAdmin = computed(() => hasRoleAtLeast(this.auth.role(), 'admin'));

  /** The proposal already reached the customer: WhatsApp copy and public link apply (US3). */
  protected readonly isDelivered = computed(() => {
    const status = this.detail()?.status;
    return status != null && DELIVERED_STATUSES.includes(status);
  });

  /** Only an `issued` version admits a response (contracts §5). */
  protected readonly canRecordResponse = computed(() => this.detail()?.status === 'issued');

  /** Only `issued`, `rejected` and `expired` can be superseded by a new version (contracts §5). */
  protected readonly canCreateVersion = computed(() => {
    const status = this.detail()?.status;
    return status === 'issued' || status === 'rejected' || status === 'expired';
  });

  /** `accepted`, `voided` and `superseded` are closed for voiding (contracts §5). */
  protected readonly canVoid = computed(() => {
    const status = this.detail()?.status;
    return (
      status != null && status !== 'accepted' && status !== 'voided' && status !== 'superseded'
    );
  });

  /**
   * Currencies still missing a rate: whatever the RPC reported, otherwise the lines whose
   * tariff currency differs and carry no rate. A filter, never an amount (FR-002).
   */
  protected readonly pendingCurrencies = computed<string[]>(() => {
    const reported = this.breakdown()?.pending_currencies;
    if (reported) {
      return reported;
    }
    const currency = this.detail()?.currency;
    if (!currency) {
      return [];
    }
    const pending = new Set<string>();
    for (const line of this.lines()) {
      if (line.exchange_rate == null && line.tariff_currency !== currency) {
        pending.add(line.tariff_currency);
      }
    }
    return [...pending];
  });

  /** Header primary (audit §8.7): issue, record the answer, confirm or open the reservation. */
  protected readonly primary = computed(() => {
    const current = this.detail();
    return current
      ? quotationPrimaryAction({
          status: current.status,
          reservationChecked: this.reservationChecked(),
          linkedReservation: this.linkedReservation(),
        })
      : null;
  });

  /** «Más acciones» is drawn only when it has at least one item. */
  protected readonly hasMenu = computed(
    () => this.isDelivered() || this.canCreateVersion() || this.isAdmin(),
  );

  /** The cap errors share one sentence (contracts §7); everything else keeps its message. */
  protected readonly errorMessage = computed<string | null>(() => {
    const failure = this.error();
    if (!failure) {
      return null;
    }
    if (failure.code === 'VALIDITY_EXCEEDS_HOLD' || failure.code === 'VALIDITY_EXCEEDS_30_DAYS') {
      return VALIDITY_CAP_COPY;
    }
    return failure.message;
  });

  protected readonly directionLabel = (direction: QuotationAdjustmentDirection) =>
    QUOTATION_ADJUSTMENT_DIRECTION_LABELS[direction];
  protected readonly kindLabel = (kind: QuotationAdjustmentKind) =>
    QUOTATION_ADJUSTMENT_KIND_LABELS[kind];

  private textsBaseline = '';
  private termsBaseline = '';
  private draftStartedFor: string | null = null;
  private caseRequest = 0;
  private pickRequest = 0;

  private readonly commitCandidateSearch = debounce((value: string) => {
    void this.loadCandidates(value.trim());
  }, LIST_SEARCH_DEBOUNCE_MS);

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.commitCandidateSearch.cancel();
    });

    effect(() => {
      const versionId = this.versionId();
      const preReservationId = this.preReservationId();
      untracked(() => {
        if (versionId) {
          void this.load(versionId);
        } else if (preReservationId) {
          void this.startDraft(preReservationId);
        } else {
          this.showPicker();
        }
      });
    });
  }

  /**
   * `unsavedChangesGuard` only matters while the version is a draft: issued money and
   * texts are frozen by the server and can no longer be edited here.
   */
  hasUnsavedChanges(): boolean {
    if (this.allowLeave() || this.detail()?.status !== 'draft') {
      return false;
    }
    return (
      this.textsSnapshot() !== this.textsBaseline || this.termsSnapshot() !== this.termsBaseline
    );
  }

  protected lineId(line: BreakdownLine): string {
    return line.line_id ?? line.id;
  }

  protected linePax(line: BreakdownLine): string {
    const adults = `${line.adults} ${line.adults === 1 ? 'adulto' : 'adultos'}`;
    const children =
      line.children > 0 ? ` · ${line.children} ${line.children === 1 ? 'niño' : 'niños'}` : '';
    return `${adults}${children} · cantidad ${line.quantity}`;
  }

  protected lineDates(line: BreakdownLine): string {
    const start = formatCalendarDay(line.start_date);
    return line.end_date ? `${start} – ${formatCalendarDay(line.end_date)}` : start;
  }

  protected chargeLabel(chargeType: ChargeType): string {
    return CHARGE_TYPE_LABELS[chargeType];
  }

  protected scopeLabel(adjustment: QuotationAdjustment): string {
    if (!adjustment.pre_reservation_item_id) {
      return 'Global';
    }
    const line = this.lines().find(
      (candidate) => candidate.pre_reservation_item_id === adjustment.pre_reservation_item_id,
    );
    return line?.item_label ?? 'Línea';
  }

  protected valueLabel(adjustment: QuotationAdjustment): string {
    if (adjustment.kind === 'percent') {
      return `${formatQuantity(adjustment.value)} %`;
    }
    return formatMoney(adjustment.value, this.detail()?.currency);
  }

  protected basisLabel(line: BreakdownLine): string {
    return chargeBasisLabel(line.charge_type, line.charge_basis);
  }

  protected candidateLabel(row: PreReservationListRow): string {
    const customer = customerDisplayName({
      first_name: row.customer_first_name,
      last_name: row.customer_last_name,
      is_anonymized: row.customer_is_anonymized,
    });
    return `${row.reference} · ${customer} · ${PRE_RESERVATION_STATUS_LABELS[row.status]}`;
  }

  protected onCandidateSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.candidateQuery.set(value);
    this.commitCandidateSearch(value);
  }

  protected onCandidateChange(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.picked.set(id);
    void this.loadPickedQuotations(id);
  }

  protected quotationLabel(row: QuotationListRow): string {
    const reference = row.reference ? `${row.reference} v${row.version_number}` : 'Borrador';
    return `${reference} (${QUOTATION_STATUS_LABELS[row.status]})`;
  }

  protected openResponse(): void {
    this.error.set(null);
    this.responseKind.set(null);
    this.responseOpen.set(true);
  }

  protected async onConfirmResponse(): Promise<void> {
    const kind = this.responseKind();
    if (kind) {
      await this.onRecordResponse(kind);
    }
  }

  protected openVoid(): void {
    this.error.set(null);
    this.voidReason.set('');
    this.voidDialogOpen.set(true);
  }

  /** Re-opens the delivery dialog while the link is still known in this session. */
  protected async openDelivery(): Promise<void> {
    const link = this.publicLink();
    const versionId = this.detail()?.id;
    if (!link || !versionId) {
      return;
    }
    this.delivery.set({ link, message: await this.shareMessage(versionId, link) });
  }

  protected onCreateDraft(): void {
    const preReservationId = this.picked();
    if (preReservationId) {
      void this.startDraft(preReservationId);
    }
  }

  protected onRateInput(currency: string, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.rateDraft.update((current) => ({ ...current, [currency]: value }));
  }

  protected async saveRate(currency: string): Promise<void> {
    const rate = Number(this.rateDraft()[currency]);
    if (!Number.isFinite(rate) || rate <= 0) {
      this.error.set(toAppError({ message: 'EXCHANGE_RATE_INVALID' }));
      return;
    }
    if (await this.mutate((versionId) => this.quotes.setExchangeRate(versionId, currency, rate))) {
      this.rateDraft.update((current) => {
        const next = { ...current };
        delete next[currency];
        return next;
      });
    }
  }

  protected async onTaxChange(line: BreakdownLine, event: Event): Promise<void> {
    const rate = (event.target as HTMLInputElement).valueAsNumber;
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      this.error.set(toAppError({ message: 'TAX_RATE_OUT_OF_RANGE' }));
      await this.reload();
      return;
    }
    await this.mutate(() => this.quotes.setTax(this.lineId(line), rate));
  }

  protected async onRecalculate(): Promise<void> {
    const versionId = this.detail()?.id;
    if (!versionId || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      // The screen paints exactly what the RPC returned; the reload only refreshes the
      // rows that do not travel in the breakdown (texts, adjustments, reference).
      const prices = await this.quotes.recalculate(versionId);
      await this.reload(prices);
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.saving.set(false);
    }
  }

  protected async onSaveAdjustment(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set(null);
    await submit(this.adjustmentForm, async (fields) => {
      const versionId = this.detail()?.id;
      if (!versionId) {
        return undefined;
      }
      try {
        await this.quotes.saveAdjustment(versionId, {
          pre_reservation_item_id: fields.target().value() || null,
          label: fields.label().value().trim(),
          direction: fields.direction().value(),
          kind: fields.kind().value(),
          value: fields.value().value(),
        });
        this.adjustmentDraft.set({ ...EMPTY_ADJUSTMENT });
        this.toast.success('Ajuste guardado.');
        await this.reload();
      } catch (failure) {
        this.error.set(toAppError(failure));
      }
      return undefined;
    });
  }

  protected async onDeleteAdjustment(adjustment: QuotationAdjustment): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: '¿Eliminar este ajuste?',
      message: 'El ajuste deja de aplicarse y el sistema recalcula el total de la propuesta.',
      details: [
        { label: 'Ajuste', value: adjustment.label },
        { label: 'Valor', value: this.valueLabel(adjustment) },
      ],
      confirmLabel: 'Eliminar ajuste',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }
    if (await this.mutate(() => this.quotes.deleteAdjustment(adjustment.id))) {
      this.toast.success('Ajuste eliminado.');
    }
  }

  protected async onSaveTexts(event: Event): Promise<void> {
    event.preventDefault();
    const versionId = this.detail()?.id;
    if (!versionId) {
      return;
    }
    const texts = this.textsDraft();
    const saved = await this.mutate(() =>
      this.quotes.setTexts(versionId, {
        inclusions: texts.inclusions,
        exclusions: texts.exclusions,
        notes: texts.notes,
      }),
    );
    if (saved) {
      this.textsBaseline = this.textsSnapshot();
      this.toast.success('Los textos de la propuesta se guardaron.');
    }
  }

  protected async onIssue(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set(null);
    await submit(this.termsForm, async (fields) => {
      const versionId = this.detail()?.id;
      if (!versionId) {
        return undefined;
      }
      this.saving.set(true);
      try {
        const validUntil = fields.validUntil().value();
        await this.quotes.setTerms(
          versionId,
          fields.terms().value(),
          validUntil ? new Date(validUntil).toISOString() : null,
        );
        this.termsBaseline = this.termsSnapshot();
        const issued = await this.quotes.issue(versionId);
        this.toast.success(`Cotización ${issued.reference} emitida.`);
        await this.reload();
        await this.openDelivery();
      } catch (failure) {
        this.error.set(toAppError(failure));
      } finally {
        this.saving.set(false);
      }
      return undefined;
    });
    // The header button submits this form from far above it: bring the missing field into view.
    if (this.termsForm.terms().invalid()) {
      document.getElementById('terms')?.focus();
    }
  }

  protected onVoidReasonInput(event: Event): void {
    this.voidReason.set((event.target as HTMLInputElement).value);
  }

  /**
   * Copies the server-built WhatsApp body plus the public link (T023, research R-009).
   * The RPC carries no URL; the `Detalle:` line uses the token kept in `sessionStorage`
   * at issue time, so the button is only offered while that token is still around.
   */
  protected async onCopyWhatsApp(): Promise<void> {
    const versionId = this.detail()?.id;
    const token = versionId ? readQuotationToken(versionId) : null;
    if (!versionId || !token || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      const body = await this.quotes.whatsappText(versionId);
      await navigator.clipboard.writeText(
        quotationShareMessage(body, publicQuotationUrl(window.location.origin, token)),
      );
      this.toast.success('Texto de WhatsApp copiado al portapapeles.');
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.saving.set(false);
    }
  }

  /** Browser print dialog for the proposal detail (T023, research R-009). */
  protected onPrint(): void {
    window.print();
  }

  /** Agent-registered response on the issued version (T028, contracts §5). */
  protected async onRecordResponse(kind: QuotationResponseKind): Promise<void> {
    const versionId = this.detail()?.id;
    if (!versionId || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.quotes.recordResponse(versionId, kind);
      this.responseOpen.set(false);
      this.toast.success(RESPONSE_NOTICES[kind]);
      await this.reload();
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.saving.set(false);
    }
  }

  /**
   * Supersedes this version and opens draft vN+1 (T028, FR-006): the editor follows the
   * new draft so the agent keeps working on the fresh tariffs.
   */
  protected async onCreateVersion(): Promise<void> {
    const current = this.detail();
    const versionId = current?.id;
    if (!versionId || this.saving()) {
      return;
    }
    const confirmed = await this.confirm.ask({
      title: '¿Crear una versión nueva?',
      message:
        'La versión actual queda «Superada por nueva versión» y la nueva abre como borrador con las tarifas vigentes. El enlace público sigue siendo el mismo.',
      details: [
        { label: 'Cotización', value: current.reference ?? 'Sin emitir' },
        { label: 'Versión actual', value: String(current.version_number) },
      ],
      confirmLabel: 'Crear versión',
      tone: 'primary',
    });
    if (!confirmed) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      const draft = await this.quotes.createVersion(versionId);
      await this.router.navigate(['/sales/quotations', draft.version_id]);
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.saving.set(false);
    }
  }

  /** Admin-only void with a mandatory reason (T028, FR-012): the public link dies with it. */
  protected async onVoid(): Promise<void> {
    const versionId = this.detail()?.id;
    if (!versionId || this.saving()) {
      return;
    }
    const reason = this.voidReason().trim();
    if (!reason) {
      this.error.set(toAppError({ message: 'VOID_REASON_REQUIRED' }));
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.quotes.voidQuotation(versionId, reason);
      this.voidReason.set('');
      this.voidDialogOpen.set(false);
      this.toast.success('Cotización anulada. El enlace público dejó de funcionar.');
      await this.reload();
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.saving.set(false);
    }
  }

  /** True while the guard may warn: flipped off around navigations we caused ourselves. */
  private allowLeave(): boolean {
    return this.phase() === 'creating';
  }

  private textsSnapshot(): string {
    return JSON.stringify(this.textsDraft());
  }

  private termsSnapshot(): string {
    return JSON.stringify(this.termsDraft());
  }

  private showPicker(): void {
    this.phase.set('picker');
    this.detail.set(null);
    this.breakdown.set(null);
    void this.loadCandidates(this.candidateQuery().trim());
  }

  private async loadCandidates(query: string): Promise<void> {
    this.candidatesLoading.set(true);
    try {
      // `quote_eligible` mirrors `assert_pre_reservation_quotable`; the RPC decides anyway.
      const page = await this.preReservations.listPage({ q: query, page: 1 });
      this.candidates.set(page.rows.filter((row) => row.quote_eligible));
    } catch (failure) {
      this.error.set(toAppError(failure));
      this.candidates.set([]);
    } finally {
      this.candidatesLoading.set(false);
    }
  }

  /** `?preReservationId=`: create — or reopen — the draft, then rewrite the URL (T014). */
  private async startDraft(preReservationId: string): Promise<void> {
    if (this.draftStartedFor === preReservationId) {
      return;
    }
    this.draftStartedFor = preReservationId;
    this.phase.set('creating');
    this.error.set(null);
    try {
      const draft = await this.quotes.createDraft(preReservationId);
      await this.router.navigate(['/sales/quotations', draft.version_id], { replaceUrl: true });
    } catch (failure) {
      this.error.set(toAppError(failure));
      this.draftStartedFor = null;
      this.showPicker();
    }
  }

  private async load(versionId: string): Promise<void> {
    this.phase.set('loading');
    this.detail.set(null);
    this.breakdown.set(null);
    this.notFound.set(false);
    this.error.set(null);
    this.publicLink.set(null);
    try {
      const detail = await this.quotes.getById(versionId);
      if (!detail) {
        this.notFound.set(true);
        this.phase.set('failed');
        return;
      }
      this.applyDetail(detail);
      this.textsDraft.set({
        inclusions: detail.inclusions,
        exclusions: detail.exclusions,
        notes: detail.commercial_notes ?? '',
      });
      this.termsDraft.set({
        terms: detail.terms,
        validUntil: toLocalInput(detail.valid_until),
      });
      this.adjustmentDraft.set({ ...EMPTY_ADJUSTMENT });
      this.rateDraft.set({});
      this.voidReason.set('');
      this.textsBaseline = this.textsSnapshot();
      this.termsBaseline = this.termsSnapshot();
      this.phase.set('editor');
    } catch (failure) {
      this.error.set(toAppError(failure));
      this.phase.set('failed');
    }
  }

  /** Server refresh after a mutation; keeps local draft texts that were not saved yet. */
  private async reload(breakdown?: QuotationBreakdown): Promise<void> {
    const versionId = this.versionId();
    if (!versionId) {
      return;
    }
    try {
      const detail = await this.quotes.getById(versionId);
      if (!detail) {
        this.notFound.set(true);
        this.phase.set('failed');
        return;
      }
      this.applyDetail(detail, breakdown);
    } catch (failure) {
      this.error.set(toAppError(failure));
    }
  }

  private applyDetail(detail: QuotationDetail, breakdown?: QuotationBreakdown): void {
    this.detail.set(detail);
    this.breakdown.set(breakdown ?? breakdownOf(detail));
    const token = DELIVERED_STATUSES.includes(detail.status) ? readQuotationToken(detail.id) : null;
    this.publicLink.set(token ? publicQuotationUrl(window.location.origin, token) : null);
    void this.checkLinkedReservation(detail).then(() => this.loadCase(detail));
  }

  /** Secondary read: timeline and customer link; failures only leave stages empty. */
  private async loadCase(detail: QuotationDetail): Promise<void> {
    const request = ++this.caseRequest;
    const loaded = await this.cases.fromQuotation(detail.id, this.linkedReservation());
    if (request !== this.caseRequest || this.detail()?.id !== detail.id) {
      return;
    }
    this.trail.set(buildCaseTrail(loaded.parts, 'quotation'));
    this.customer.set(loaded.customer);
  }

  /** Server WhatsApp body + link; with no body (read failed) the link alone still works. */
  private async shareMessage(versionId: string, link: string): Promise<string> {
    try {
      return quotationShareMessage(await this.quotes.whatsappText(versionId), link);
    } catch {
      return quotationShareMessage('', link);
    }
  }

  private async loadPickedQuotations(preReservationId: string): Promise<void> {
    const request = ++this.pickRequest;
    this.pickedQuotations.set([]);
    if (!preReservationId) {
      return;
    }
    try {
      const rows = await this.quotes.listForPreReservation(preReservationId);
      if (request === this.pickRequest) {
        this.pickedQuotations.set(liveQuotations(rows));
      }
    } catch {
      // Only a hint: the draft RPC keeps deciding.
    }
  }

  /**
   * Accepted versions may already be a reservation. A failed read falls back to the
   * «Confirmar reserva» link: the server still rejects a second confirmation.
   */
  private async checkLinkedReservation(detail: QuotationDetail): Promise<void> {
    this.linkedReservation.set(null);
    this.reservationChecked.set(false);
    if (detail.status !== 'accepted') {
      return;
    }
    try {
      const booked = await this.reservations.findByQuotationVersion(detail.id);
      if (this.detail()?.id === detail.id) {
        this.linkedReservation.set(booked);
      }
    } catch {
      this.linkedReservation.set(null);
    } finally {
      if (this.detail()?.id === detail.id) {
        this.reservationChecked.set(true);
      }
    }
  }

  private async mutate(action: (versionId: string) => Promise<unknown>): Promise<boolean> {
    const versionId = this.detail()?.id;
    if (!versionId || this.saving()) {
      return false;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await action(versionId);
      await this.reload();
      return true;
    } catch (failure) {
      this.error.set(toAppError(failure));
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}

/**
 * The header amounts of a freshly loaded version, copied column-for-column from
 * `quotation_versions` (they are persisted by the pricing core, never summed here).
 */
function breakdownOf(detail: QuotationDetail): QuotationBreakdown {
  return {
    version_id: detail.id,
    version_number: detail.version_number,
    status: detail.status,
    currency: detail.currency,
    subtotal: detail.subtotal,
    tax_total: detail.tax_total,
    adjustment_total: detail.adjustment_total,
    total: detail.total,
    lines: detail.lines,
  };
}

/** `datetime-local` value for an instant, in the browser's timezone. */
function toLocalInput(iso: string | null): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}
