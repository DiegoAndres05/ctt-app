import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { hasRoleAtLeast } from '../../../../core/auth/models/user.model';
import { AuthService } from '../../../../core/auth/services/auth.service';
import type { AssigneeOption } from '../../../../core/customers/services/request.service';
import { customerDisplayName } from '../../../../core/customers/models/customer.model';
import {
  quoteEligibilityReason,
  type PreReservationDetail,
  type PreReservationItem,
  type VerificationTimes,
} from '../../../../core/pre-reservations/models/pre-reservation.model';
import {
  AVAILABILITY_EVENT_KIND_LABELS,
  AVAILABILITY_STATUS_LABELS,
  CONTACT_METHOD_LABELS,
  type AvailabilityEventKind,
  type ProviderContactMethod,
  type VerificationEvent,
  type VerificationQueueRow,
} from '../../../../core/pre-reservations/models/verification.model';
import { providerContactLinks } from '../../../../core/pre-reservations/provider-contact-links';
import { AvailabilityVerificationService } from '../../../../core/pre-reservations/services/availability-verification.service';
import {
  PreReservationService,
  type BookableOption,
  type BookableProvider,
  type PreReservationAddItemInput,
} from '../../../../core/pre-reservations/services/pre-reservation.service';
import { toAppError, type AppError } from '../../../../core/error/error-handler';
import { AlertComponent } from '../../../../shared/components/alert/alert.component';
import { SpinnerComponent } from '../../../../shared/components/spinner/spinner.component';
import { VerificationOutcomeFormComponent } from '../../verification/verification-outcome-form/verification-outcome-form.component';
import {
  buildCreatePayload,
  emptyItemDraft,
  todayIso,
  validateItemDrafts,
  type PreReservationIssue,
  type PreReservationItemDraft,
} from '../pre-reservation-create/pre-reservation-payload';
import { BackLinkComponent } from '../../../../shared/components/back-link/back-link.component';
import { formatCalendarDay, AppDatePipe } from '../../../../shared/format/dates';
import { MoneyPipe } from '../../../../shared/format/money';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { DERIVED_BADGES } from '../../../../shared/components/status-badge/status-badge.model';
import { ActionMenuComponent } from '../../../../shared/components/action-menu/action-menu.component';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ConfirmService } from '../../../../shared/components/confirm-dialog/confirm.service';
import { DrawerComponent } from '../../../../shared/components/drawer/drawer.component';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import type { QuotationListRow } from '../../../../core/quotations/models/quotation.model';
import { QuotationService } from '../../../../core/quotations/services/quotation.service';
import {
  buildCaseTrail,
  liveQuotations,
  pickCaseQuotation,
  type CaseNode,
} from '../../shared/case-trail';
import { CaseTrailService } from '../../shared/case-trail.service';
import { CaseTimelineComponent } from '../../shared/case-timeline.component';
import {
  canAuthorizeQuoteException,
  preReservationPrimaryAction,
  preReservationWaitingNote,
} from '../../shared/primary-action';

type DialogKind = 'cancel' | 'override' | 'withdraw';

/** One rendered table row: a main line followed by its indented alternatives. */
interface ServiceRow {
  item: PreReservationItem;
  alternative: boolean;
}

/**
 * Pre-reservation detail (US1 base + US3 actions + US4 traceability).
 *
 * The «Servicios» table carries the US3 per-row actions (start, record outcome, promote,
 * withdraw) wired through `PreReservationService` and `AvailabilityVerificationService`;
 * every action reloads through `reload()`. US3 also adds the «Agregar servicio» line form
 * (one row built with the US1 payload helpers), the «Operador asignado» selector with
 * «Asignarme», the «Cotización» section with the admin «Autorizar excepción», and
 * «Cancelar pre-reserva». US4 appends the «Historial» and «Tiempos de verificación»
 * sections. The status itself is only ever read here — `refresh_pre_reservation_status`
 * owns it (R-003).
 */
@Component({
  selector: 'app-pre-reservation-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActionMenuComponent,
    BackLinkComponent,
    CaseTimelineComponent,
    ConfirmDialogComponent,
    DrawerComponent,
    MoneyPipe,
    PageHeaderComponent,
    RouterLink,
    AlertComponent,
    SpinnerComponent,
    VerificationOutcomeFormComponent,
    AppDatePipe,
    StatusBadgeComponent,
  ],
  template: `
    <div class="stack">
      @if (loading() && !detail()) {
        <app-back-link to="/sales/pre-reservations" label="Volver a pre-reservas" />
        <app-spinner label="Cargando pre-reserva…" />
      } @else if (loadError(); as failure) {
        <app-back-link to="/sales/pre-reservations" label="Volver a pre-reservas" />
        <app-alert kind="error">{{ failure.message }}</app-alert>
      } @else if (detail(); as current) {
        <app-page-header
          eyebrow="Pre-reserva"
          [title]="current.reference"
          backTo="/sales/pre-reservations"
          backLabel="Volver a pre-reservas"
        >
          <app-status-badge pageBadges domain="pre-reservation" [status]="current.status" />
          @if (current.quote_eligible && current.status !== 'verified') {
            <app-status-badge
              pageBadges
              [label]="derived.quoteReady.label"
              [tone]="derived.quoteReady.tone"
            />
          }
          <p pageMeta class="meta-line">
            @if (current.customer; as linkedCustomer) {
              <span>
                Cliente:
                <a [routerLink]="['/sales/customers', linkedCustomer.id]">{{
                  customerName(linkedCustomer)
                }}</a>
              </span>
            }
            <span>Responsable: {{ current.agent?.full_name || '—' }}</span>
            @if (current.expires_at) {
              <span>Vence {{ current.expires_at | appDate: 'datetime' }}</span>
            }
            @if (waitingNote(); as note) {
              <span class="waiting">{{ note }}</span>
            }
          </p>
          <div pageActions class="page-actions">
            @if (primary(); as action) {
              @switch (action.id) {
                @case ('pre-reservation.create-quotation') {
                  <a
                    class="primary button-link"
                    [routerLink]="['/sales/quotations/new']"
                    [queryParams]="{ preReservationId: current.id }"
                  >
                    {{ action.label }}
                  </a>
                }
                @case ('pre-reservation.view-quotation') {
                  <a
                    class="primary button-link"
                    [routerLink]="['/sales/quotations', liveQuotation()?.versionId]"
                  >
                    {{ action.label }}
                  </a>
                }
                @case ('pre-reservation.go-to-verification') {
                  <a class="primary button-link" routerLink="/sales/verification">
                    {{ action.label }}
                  </a>
                }
                @case ('pre-reservation.authorize-exception') {
                  <button
                    type="button"
                    class="primary"
                    [disabled]="busy()"
                    (click)="openOverride()"
                  >
                    {{ action.label }}…
                  </button>
                }
              }
            }
          </div>
          @if (current.status !== 'cancelled') {
            <app-action-menu pageActions>
              @if (current.quote_eligible && primary()?.id === 'pre-reservation.view-quotation') {
                <a
                  class="menu-item"
                  [routerLink]="['/sales/quotations/new']"
                  [queryParams]="{ preReservationId: current.id }"
                >
                  Crear otra cotización
                </a>
              }
              <button type="button" class="menu-item" (click)="openAddService()">
                Agregar servicio…
              </button>
              @if (canVerify()) {
                <button type="button" class="menu-item" [disabled]="busy()" (click)="assignToMe()">
                  Asignarme la verificación
                </button>
              }
              @if (
                canAuthorizeOverride(current) &&
                primary()?.id !== 'pre-reservation.authorize-exception'
              ) {
                <button type="button" class="menu-item" (click)="openOverride()">
                  Autorizar excepción…
                </button>
              }
            </app-action-menu>
          }
          @if (trail().length > 0) {
            <app-case-timeline pageTimeline [nodes]="trail()" />
          }
        </app-page-header>

        @switch (current.status) {
          @case ('verified') {
            <app-alert kind="success">
              Disponibilidad verificada con los proveedores. Aún no es una reserva confirmada.
            </app-alert>
          }
          @case ('pending_verification') {
            <app-alert kind="info">
              Esta pre-reserva no es una reserva confirmada. Requiere verificación de disponibilidad
              con los proveedores.
            </app-alert>
          }
          @case ('partially_verified') {
            <app-alert kind="info">
              Esta pre-reserva no es una reserva confirmada. Faltan servicios por verificar con los
              proveedores.
            </app-alert>
          }
          @case ('requires_adjustment') {
            <app-alert kind="warning">
              Esta pre-reserva no es una reserva confirmada. Algún servicio no está disponible o
              tiene una alternativa sugerida.
            </app-alert>
          }
          @case ('expired') {
            <app-alert kind="warning">
              Esta pre-reserva no es una reserva confirmada. Venció la retención de algún servicio
              disponible.
            </app-alert>
          }
        }

        @if (current.status === 'cancelled') {
          <app-alert kind="warning">Pre-reserva cancelada: {{ current.cancel_reason }}</app-alert>
        }

        @if (actionError(); as failure) {
          @if (!dialog() && !addOpen()) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          }
        }

        <section class="section" [class.is-disabled]="current.status === 'cancelled'">
          <h2>Resumen</h2>
          <dl class="facts">
            <div>
              <dt>Solicitud</dt>
              <dd>
                @if (current.request; as linkedRequest) {
                  <a [routerLink]="['/sales/requests', linkedRequest.id]">
                    {{ linkedRequest.reference }}
                  </a>
                } @else {
                  {{ current.request_id }}
                }
              </dd>
            </div>
            <div>
              <dt>Cliente</dt>
              <dd>
                @if (current.customer; as linkedCustomer) {
                  <a [routerLink]="['/sales/customers', linkedCustomer.id]">
                    {{ customerName(linkedCustomer) }}
                  </a>
                } @else {
                  —
                }
              </dd>
            </div>
            <div>
              <dt>Responsable</dt>
              <dd>{{ current.agent?.full_name || '—' }}</dd>
            </div>
            <div>
              <dt>Creada</dt>
              <dd>{{ current.created_at | appDate: 'datetime' }}</dd>
            </div>
            <div>
              <dt>Vence</dt>
              <dd>{{ current.expires_at | appDate: 'datetime' }}</dd>
            </div>
          </dl>

          <label for="detail-operator">Operador asignado</label>
          <select
            id="detail-operator"
            (change)="onOperatorChange($event)"
            [disabled]="current.status === 'cancelled' || busy()"
          >
            <option value="" [selected]="!current.assigned_operator_id">Sin asignar</option>
            @for (person of operators(); track person.id) {
              <option [value]="person.id" [selected]="person.id === current.assigned_operator_id">
                {{ person.full_name }}
              </option>
            }
          </select>
          <p class="hint">
            Puedes dejarlo sin asignar; quien gestione la verificación aparecerá en el detalle.
          </p>
        </section>

        <section class="section" [class.is-disabled]="current.status === 'cancelled'">
          <h2>Servicios</h2>
          <div class="table-wrap">
            <table class="data">
              <thead>
                <tr>
                  <th>Servicio</th>
                  <th>Fechas</th>
                  <th>Pasajeros</th>
                  <th>Proveedor</th>
                  <th>Estado</th>
                  <th>Retención</th>
                  <th>Verificado por</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (row of serviceRows(); track row.item.id) {
                  <tr [class.withdrawn]="row.item.withdrawn_at !== null">
                    <td [class.alternative]="row.alternative">
                      @if (row.alternative) {
                        <span class="tag">Alternativa</span>
                      }
                      {{ row.item.item_label }}
                      @if (row.item.withdrawn_at) {
                        <span class="muted">Retirado: {{ row.item.withdrawn_reason }}</span>
                      }
                    </td>
                    <td>{{ itemDates(row.item) }}</td>
                    <td>{{ itemPax(row.item) }}</td>
                    <td>
                      @if (row.item.provider_name; as providerName) {
                        {{ providerName }}
                        @if (contactLinks(row.item); as links) {
                          @if (links.tel) {
                            <a [href]="links.tel">Llamar</a>
                          }
                          @if (links.whatsapp) {
                            <a [href]="links.whatsapp" target="_blank" rel="noopener noreferrer">
                              WhatsApp
                            </a>
                          }
                          @if (links.mailto) {
                            <a [href]="links.mailto">Correo</a>
                          }
                        }
                      } @else {
                        —
                      }
                    </td>
                    <td>
                      <app-status-badge
                        domain="availability"
                        [status]="row.item.verification_status"
                      />
                    </td>
                    <td>{{ row.item.hold_expires_at | appDate: 'datetime' }}</td>
                    <td>{{ row.item.verifier?.full_name || '—' }}</td>
                    <td class="row-actions">
                      @if (canAdjust(current)) {
                        @if (canVerify() && !row.item.withdrawn_at) {
                          <button
                            type="button"
                            (click)="startVerification(row.item)"
                            [disabled]="
                              row.item.verification_started_at !== null ||
                              busyItemId() === row.item.id
                            "
                            [attr.aria-describedby]="
                              row.item.verification_started_at ? 'started-' + row.item.id : null
                            "
                          >
                            Iniciar gestión
                          </button>
                          <button
                            type="button"
                            (click)="openOutcome(row.item)"
                            [disabled]="busyItemId() === row.item.id"
                          >
                            Registrar resultado
                          </button>
                          @if (row.item.verification_started_at) {
                            <span class="disabled-reason" [id]="'started-' + row.item.id">
                              Gestión ya iniciada.
                            </span>
                          }
                        }
                        @if (!row.item.withdrawn_at && row.alternative) {
                          <button
                            type="button"
                            (click)="promote(row.item)"
                            [disabled]="busyItemId() === row.item.id"
                          >
                            Promover alternativa
                          </button>
                        }
                        @if (!row.item.withdrawn_at) {
                          <button
                            type="button"
                            (click)="openWithdraw(row.item)"
                            [disabled]="busyItemId() === row.item.id"
                          >
                            Retirar línea
                          </button>
                        }
                      }
                    </td>
                  </tr>
                  @if (outcomeItem(); as openRow) {
                    @if (openRow.item_id === row.item.id) {
                      <tr class="outcome-row">
                        <td colspan="8">
                          <app-verification-outcome-form
                            [item]="openRow"
                            (saved)="onOutcomeSaved()"
                            (cancelled)="closeOutcome()"
                          />
                        </td>
                      </tr>
                    }
                  }
                }
              </tbody>
            </table>
          </div>
        </section>

        <app-drawer
          [open]="addOpen()"
          title="Agregar servicio"
          [description]="
            'Pre-reserva ' +
            current.reference +
            '. El servicio nuevo queda pendiente de verificación.'
          "
          [busy]="busy()"
          (closed)="addOpen.set(false)"
        >
          @if (actionError(); as failure) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          }
          @if (current.status !== 'cancelled') {
            <fieldset class="plain add-service">
              <legend class="visually-hidden">Nuevo servicio</legend>

              <label for="ad-kind">Tipo</label>
              <select id="ad-kind" [value]="addDraft().kind" (change)="onAddKind($event)">
                <option value="product">Producto</option>
                <option value="addon">Complemento</option>
              </select>

              <label class="req" for="ad-bookable">
                {{ addDraft().kind === 'product' ? 'Producto' : 'Complemento' }}
              </label>
              <select
                id="ad-bookable"
                [value]="bookableValue(addDraft())"
                (change)="onAddBookable($event)"
              >
                <option value="">Elige…</option>
                @for (option of optionsFor(addDraft().kind); track option.id) {
                  <option [value]="option.id">{{ option.name }}</option>
                }
              </select>
              @if (addIssue('bookable'); as message) {
                <p class="field-error">{{ message }}</p>
              }

              <label class="req" for="ad-start">Desde</label>
              <input
                id="ad-start"
                type="date"
                [min]="today"
                [value]="addDraft().startDate"
                (change)="onAddDate('startDate', $event)"
              />
              @if (addIssue('startDate'); as message) {
                <p class="field-error">{{ message }}</p>
              }

              <label [class.req]="isAccommodation(addDraft())" for="ad-end">Hasta</label>
              <input
                id="ad-end"
                type="date"
                [min]="addDraft().startDate || today"
                [value]="addDraft().endDate"
                (change)="onAddDate('endDate', $event)"
              />
              @if (addIssue('endDate'); as message) {
                <p class="field-error">{{ message }}</p>
              }

              <label class="req" for="ad-adults">Adultos</label>
              <input
                id="ad-adults"
                type="number"
                min="1"
                max="99"
                [value]="addDraft().adults"
                (input)="onAddNumber('adults', $event)"
              />
              @if (addIssue('adults'); as message) {
                <p class="field-error">{{ message }}</p>
              }

              <label for="ad-children">Niños</label>
              <input
                id="ad-children"
                type="number"
                min="0"
                max="99"
                [value]="addDraft().children"
                (input)="onAddNumber('children', $event)"
              />
              @if (addIssue('children'); as message) {
                <p class="field-error">{{ message }}</p>
              }

              <label for="ad-quantity">Cantidad</label>
              <input
                id="ad-quantity"
                type="number"
                min="1"
                max="99"
                [value]="addDraft().quantity"
                (input)="onAddNumber('quantity', $event)"
              />
              @if (addIssue('quantity'); as message) {
                <p class="field-error">{{ message }}</p>
              }

              @if (providerOf(addDraft()); as provider) {
                <p class="notice">
                  Proveedor: {{ provider.name }} · {{ provider.contact_phone || 'sin teléfono' }} ·
                  {{ provider.contact_email || 'sin correo' }}
                </p>
              } @else {
                <label for="ad-provider">Proveedor</label>
                <input
                  id="ad-provider"
                  type="text"
                  [value]="addDraft().providerName"
                  (input)="onAddProvider('providerName', $event)"
                />
                <label for="ad-phone">Teléfono del proveedor</label>
                <input
                  id="ad-phone"
                  type="tel"
                  [value]="addDraft().providerPhone"
                  (input)="onAddProvider('providerPhone', $event)"
                />
                <label for="ad-email">Correo del proveedor</label>
                <input
                  id="ad-email"
                  type="email"
                  [value]="addDraft().providerEmail"
                  (input)="onAddProvider('providerEmail', $event)"
                />
              }

              <label for="ad-alt">Es alternativa de</label>
              <select
                id="ad-alt"
                [value]="addDraft().alternativeOf ?? ''"
                (change)="onAddAlternative($event)"
              >
                <option value="">No es alternativa</option>
                @for (target of alternativeTargets(current); track target.id) {
                  <option [value]="$index">
                    {{ $index + 1 }}. {{ target.item_label }} — {{ itemDates(target) }}
                  </option>
                }
              </select>
              <p class="hint">
                Las alternativas se verifican, pero no cuentan para el estado de la pre-reserva.
              </p>
              @if (addIssue('alternativeOf'); as message) {
                <p class="field-error">{{ message }}</p>
              }
            </fieldset>
            @if (addIssue('items'); as message) {
              <p class="field-error">{{ message }}</p>
            }
          }
          <button drawerActions type="button" (click)="addOpen.set(false)" [disabled]="busy()">
            Volver
          </button>
          <button
            drawerActions
            type="button"
            class="primary"
            (click)="addService()"
            [disabled]="busy()"
          >
            Agregar servicio
          </button>
        </app-drawer>

        <section class="section">
          <h2>Cotizaciones</h2>
          @if (current.quote_eligible) {
            <p>Lista para cotizar.</p>
          } @else {
            <p>No elegible para cotizar: {{ ineligibleReason(current) }}.</p>
          }
          @if (quotationsError()) {
            <p class="hint">No se pudieron leer las cotizaciones de esta pre-reserva.</p>
          } @else if (quotations().length === 0) {
            <p class="hint">Todavía no tiene cotizaciones.</p>
          } @else {
            @if (current.quote_eligible && liveQuotationCount() > 0) {
              <app-alert kind="warning">
                @if (liveQuotationCount() === 1) {
                  Ya tiene una cotización vigente. Revísala antes de crear otra.
                } @else {
                  Ya tiene {{ liveQuotationCount() }} cotizaciones vigentes. Revísalas antes de
                  crear otra.
                }
              </app-alert>
            }
            <div class="table-wrap">
              <table class="data">
                <thead>
                  <tr>
                    <th scope="col">Cotización</th>
                    <th scope="col">Estado</th>
                    <th scope="col" class="num">Total</th>
                    <th scope="col">Creada</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of quotations(); track row.version_id) {
                    <tr>
                      <td>
                        <a [routerLink]="['/sales/quotations', row.version_id]">
                          {{ row.reference ?? 'Borrador' }} v{{ row.version_number }}
                        </a>
                      </td>
                      <td><app-status-badge domain="quotation" [status]="row.status" /></td>
                      <td class="num">{{ row.total | money: row.currency }}</td>
                      <td>{{ row.created_at | appDate }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
          <p class="hint">La propuesta para el cliente se prepara y se envía desde Cotizaciones.</p>

          @if (current.quote_override_at; as overrideAt) {
            <p>
              Excepción autorizada por {{ current.override_by?.full_name || 'un administrador' }} el
              {{ overrideAt | appDate: 'datetime' }}.
            </p>
          }
        </section>

        <section class="section">
          <h2>Historial</h2>
          @if (historyError(); as failure) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          } @else if (history().length === 0) {
            <p>Todavía no hay eventos.</p>
          } @else {
            <ul class="events">
              @for (event of history(); track event.id) {
                <li>
                  <strong>{{ eventLabel(event.event_kind) }}</strong>
                  · {{ event.created_at | appDate: 'datetime' }} · {{ event.actor_name || '—' }}
                  @if (event.from_status || event.to_status) {
                    <span> · {{ eventTransition(event) }}</span>
                  }
                  @if (event.provider_contact_person) {
                    <span> · Contacto: {{ event.provider_contact_person }}</span>
                    @if (event.contact_method; as method) {
                      <span> ({{ methodLabel(method) }})</span>
                    }
                  }
                  @if (event.notes; as notes) {
                    <span class="muted">{{ notes }}</span>
                  }
                </li>
              }
            </ul>
          }
        </section>

        <section class="section">
          <h2>Tiempos de verificación</h2>
          @if (timesError(); as failure) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          } @else if (times(); as metrics) {
            <p>
              @if (metrics.hours_to_verified !== null) {
                Tiempo hasta verificación total: {{ metrics.hours_to_verified }} h
              } @else {
                Aún no se verifica totalmente.
              }
            </p>
            <p>
              @if (metrics.hours_to_first_start !== null) {
                Primera gestión: {{ metrics.hours_to_first_start }} h desde la creación
              } @else {
                Aún no se inicia la gestión.
              }
            </p>
            <p>
              Verificadores: {{ metrics.verifier_count }} · Líneas verificables:
              {{ metrics.item_count }}
            </p>
          } @else {
            <p>Aún no se verifica totalmente.</p>
          }
        </section>

        @if (current.status !== 'cancelled') {
          <section class="section danger-zone" aria-labelledby="pre-danger-title">
            <h2 id="pre-danger-title">Zona de peligro</h2>
            <div class="danger-row">
              <div>
                <p class="danger-title">Cancelar pre-reserva</p>
                <p class="hint">Pasa a «Cancelada» y no se podrá reactivar.</p>
              </div>
              <button
                type="button"
                class="danger"
                (click)="openDialog('cancel')"
                [disabled]="busy()"
              >
                Cancelar pre-reserva…
              </button>
            </div>
          </section>
        }

        <app-confirm-dialog
          [open]="dialog() === 'cancel'"
          [title]="'¿Cancelar la pre-reserva ' + current.reference + '?'"
          confirmLabel="Cancelar pre-reserva"
          cancelLabel="Volver sin cancelar"
          [busy]="busy()"
          [confirmDisabled]="!cancelReason().trim()"
          (confirmed)="confirmCancel()"
          (dismissed)="closeDialog()"
        >
          <dl class="facts">
            <div>
              <dt>Estado actual</dt>
              <dd><app-status-badge domain="pre-reservation" [status]="current.status" /></dd>
            </div>
            <div>
              <dt>Servicios</dt>
              <dd>{{ activeLineCount() }}</dd>
            </div>
          </dl>
          @if (actionError(); as failure) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          }
          <app-alert kind="warning">La pre-reserva no se podrá reactivar.</app-alert>
          <div class="field">
            <label class="req" for="cancel-reason">Motivo de la cancelación</label>
            <textarea
              id="cancel-reason"
              rows="3"
              [value]="cancelReason()"
              (input)="onCancelReason($event)"
            ></textarea>
          </div>
        </app-confirm-dialog>

        <app-confirm-dialog
          [open]="dialog() === 'override'"
          title="Autorizar excepción para cotizar"
          confirmLabel="Autorizar excepción"
          tone="primary"
          [busy]="busy()"
          [confirmDisabled]="!overrideReason().trim()"
          (confirmed)="authorizeException()"
          (dismissed)="closeDialog()"
        >
          <dl class="facts">
            <div>
              <dt>Pre-reserva</dt>
              <dd>{{ current.reference }}</dd>
            </div>
            <div>
              <dt>Estado actual</dt>
              <dd><app-status-badge domain="pre-reservation" [status]="current.status" /></dd>
            </div>
          </dl>
          @if (actionError(); as failure) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          }
          <p>
            Permite cotizar aunque no cumpla las reglas. La excepción quedará registrada en la
            auditoría.
          </p>
          <div class="field">
            <label class="req" for="override-reason">Motivo de la excepción</label>
            <textarea
              id="override-reason"
              rows="3"
              [value]="overrideReason()"
              (input)="onOverrideReason($event)"
            ></textarea>
          </div>
        </app-confirm-dialog>

        <app-confirm-dialog
          [open]="dialog() === 'withdraw'"
          title="¿Retirar este servicio?"
          confirmLabel="Retirar línea"
          [busy]="withdrawTarget() !== null && busyItemId() === withdrawTarget()?.id"
          [confirmDisabled]="!withdrawReason().trim()"
          (confirmed)="confirmWithdraw()"
          (dismissed)="closeWithdraw()"
        >
          @if (withdrawTarget(); as target) {
            <dl class="facts">
              <div>
                <dt>Servicio</dt>
                <dd>{{ target.item_label }}</dd>
              </div>
              <div>
                <dt>Fechas</dt>
                <dd>{{ itemDates(target) }}</dd>
              </div>
            </dl>
          }
          @if (actionError(); as failure) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          }
          <p>La línea y sus alternativas dejan de contar para la pre-reserva.</p>
          <div class="field">
            <label class="req" for="withdraw-reason">Motivo del retiro</label>
            <textarea
              id="withdraw-reason"
              rows="3"
              [value]="withdrawReason()"
              (input)="onWithdrawReason($event)"
            ></textarea>
          </div>
        </app-confirm-dialog>
      } @else {
        <app-back-link to="/sales/pre-reservations" label="Volver a pre-reservas" />
        <p>No encontramos esta pre-reserva.</p>
      }
    </div>
  `,
  styles: `
    .stack {
      display: grid;
      gap: 0.85rem;
    }

    .waiting {
      color: var(--color-info);
      font-weight: 600;
    }

    .table-wrap {
      overflow-x: auto;
    }

    .tag {
      display: inline-block;
      margin-right: 0.35rem;
      padding: 0 0.35rem;
      border-radius: 0.25rem;
      background: var(--color-warning-bg);
      color: var(--color-warning);
      font-size: 0.75rem;
    }

    .muted {
      display: block;
      font-size: 0.85rem;
      opacity: 0.8;
    }

    tr.withdrawn td {
      color: var(--color-text-muted);
    }

    td.alternative {
      padding-left: 1.5rem;
    }

    td a + a {
      margin-left: 0.4rem;
    }

    .row-actions button + button {
      margin-left: 0.4rem;
    }

    .outcome-row td {
      background: var(--color-surface-muted);
    }

    .add-service {
      display: grid;
      gap: 0.4rem;
    }

    .events {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.6rem;
    }
  `,
})
export class PreReservationDetailComponent {
  private readonly preReservations = inject(PreReservationService);
  private readonly verifications = inject(AvailabilityVerificationService);
  private readonly auth = inject(AuthService);
  private readonly quotationsApi = inject(QuotationService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly cases = inject(CaseTrailService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly loadError = signal<AppError | null>(null);
  protected readonly detail = signal<PreReservationDetail | null>(null);
  protected readonly history = signal<VerificationEvent[]>([]);
  protected readonly historyError = signal<AppError | null>(null);
  protected readonly times = signal<VerificationTimes | null>(null);
  protected readonly timesError = signal<AppError | null>(null);
  protected readonly busyItemId = signal<string | null>(null);
  protected readonly actionError = signal<AppError | null>(null);
  protected readonly outcomeItem = signal<VerificationQueueRow | null>(null);
  protected readonly withdrawTarget = signal<PreReservationItem | null>(null);
  protected readonly withdrawReason = signal('');
  protected readonly busy = signal(false);
  protected readonly operators = signal<AssigneeOption[]>([]);
  protected readonly bookables = signal<BookableOption[]>([]);
  protected readonly addDraft = signal<PreReservationItemDraft>(emptyItemDraft());
  protected readonly addIssues = signal<PreReservationIssue[]>([]);
  protected readonly overrideReason = signal('');
  protected readonly cancelReason = signal('');
  protected readonly today = todayIso();
  protected readonly dialog = signal<DialogKind | null>(null);
  protected readonly addOpen = signal(false);
  /** Quotations of this pre-reservation (B-23), from `quotation_list`. */
  protected readonly quotations = signal<QuotationListRow[]>([]);
  protected readonly quotationsError = signal(false);
  protected readonly trail = signal<CaseNode[]>([]);
  protected readonly derived = DERIVED_BADGES;
  protected readonly liveQuotationCount = computed(() => liveQuotations(this.quotations()).length);
  /** The quotation that represents the case, while it is still live (accepted first). */
  protected readonly liveQuotation = computed(() => {
    const picked = pickCaseQuotation(liveQuotations(this.quotations()));
    return picked
      ? {
          versionId: picked.version_id,
          reference: picked.reference ? `${picked.reference} v${picked.version_number}` : null,
        }
      : null;
  });
  protected readonly activeLineCount = computed(
    () => (this.detail()?.items ?? []).filter((item) => !item.withdrawn_at).length,
  );
  /** Header primary (audit §8.7). */
  protected readonly primary = computed(() => {
    const current = this.detail();
    return current
      ? preReservationPrimaryAction({
          status: current.status,
          quoteEligible: current.quote_eligible,
          role: this.auth.role(),
          liveQuotation: this.liveQuotation(),
        })
      : null;
  });
  protected readonly waitingNote = computed(() => {
    const current = this.detail();
    return current
      ? preReservationWaitingNote({
          status: current.status,
          quoteEligible: current.quote_eligible,
          role: this.auth.role(),
        })
      : null;
  });
  private caseRequest = 0;
  /** Bookables and operators load once per component instance (see `loadAux`). */
  private auxLoaded = false;
  protected readonly eventLabel = (kind: AvailabilityEventKind) =>
    AVAILABILITY_EVENT_KIND_LABELS[kind];
  protected readonly methodLabel = (method: ProviderContactMethod) => CONTACT_METHOD_LABELS[method];

  /** Only operators and admins work availability (contracts §3.2). */
  protected readonly canVerify = computed(() => hasRoleAtLeast(this.auth.role(), 'operator'));

  /** Main lines with their alternatives nested right after each one (position order). */
  protected readonly serviceRows = computed<ServiceRow[]>(() => {
    const items = this.detail()?.items ?? [];
    const rows: ServiceRow[] = [];
    for (const item of items) {
      if (item.alternative_of_item_id) {
        continue;
      }
      rows.push({ item, alternative: false });
      for (const alternative of items) {
        if (alternative.alternative_of_item_id === item.id) {
          rows.push({ item: alternative, alternative: true });
        }
      }
    }
    return rows;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      void this.load(id);
    });
  }

  /** Reload hook for the actions US3 adds (assign, verify, withdraw, promote…). */
  protected reload(): void {
    void this.load(this.id());
  }

  protected customerName(customer: NonNullable<PreReservationDetail['customer']>): string {
    return customerDisplayName(customer);
  }

  protected itemDates(item: PreReservationItem): string {
    const start = formatCalendarDay(item.start_date);
    if (!item.end_date) {
      return start;
    }
    return `${start} – ${formatCalendarDay(item.end_date)}`;
  }

  protected itemPax(item: PreReservationItem): string {
    const adults = `${item.adults} ${item.adults === 1 ? 'adulto' : 'adultos'}`;
    const children =
      item.children > 0 ? ` · ${item.children} ${item.children === 1 ? 'niño' : 'niños'}` : '';
    return `${adults}${children} · cantidad ${item.quantity}`;
  }

  protected contactLinks(item: PreReservationItem): ReturnType<typeof providerContactLinks> {
    return providerContactLinks(item);
  }

  /** Adjustments (row actions) are closed once the pre-reservation is cancelled. */
  protected canAdjust(current: PreReservationDetail): boolean {
    return current.status !== 'cancelled';
  }

  /** «Autorizar excepción» is admin-only and never offered on verified/cancelled rows (contracts §6.3). */
  protected canAuthorizeOverride(current: PreReservationDetail): boolean {
    return canAuthorizeQuoteException(current.status, this.auth.role());
  }

  protected openAddService(): void {
    this.actionError.set(null);
    this.addIssues.set([]);
    this.addOpen.set(true);
  }

  protected openOverride(): void {
    this.openDialog('override');
  }

  protected openDialog(kind: DialogKind): void {
    this.actionError.set(null);
    this.dialog.set(kind);
  }

  protected closeDialog(): void {
    this.dialog.set(null);
  }

  /** Why the row is not quotable yet; `quote_eligible` owns the rule (R-008). */
  protected ineligibleReason(current: PreReservationDetail): string {
    return quoteEligibilityReason(current) ?? 'no cumple todavía las reglas de elegibilidad';
  }

  /** Main, non-withdrawn lines an alternative of the line form may point at (contracts §1). */
  protected alternativeTargets(current: PreReservationDetail): PreReservationItem[] {
    return current.items.filter((item) => !item.alternative_of_item_id && !item.withdrawn_at);
  }

  /** Message of an «Agregar servicio» issue; `field` is relative to the single row. */
  protected addIssue(field: string): string | null {
    const key = field === 'items' ? 'items' : `item-0.${field}`;
    return this.addIssues().find((issue) => issue.field === key)?.message ?? null;
  }

  protected optionsFor(kind: 'product' | 'addon'): BookableOption[] {
    return this.bookables().filter((option) =>
      kind === 'product' ? option.kind !== 'addon' : option.kind === 'addon',
    );
  }

  protected bookableValue(item: PreReservationItemDraft): string {
    return (item.kind === 'product' ? item.productId : item.addonId) ?? '';
  }

  protected isAccommodation(item: PreReservationItemDraft): boolean {
    return item.itemKind === 'accommodation';
  }

  /** Read-only provider snapshot of the selected product, when it has an active provider. */
  protected providerOf(item: PreReservationItemDraft): BookableProvider | null {
    if (item.kind !== 'product' || !item.productId || !item.productHasProvider) {
      return null;
    }
    return this.bookables().find((option) => option.id === item.productId)?.provider ?? null;
  }

  /** Reassigns the verification operator (RPC `assign_pre_reservation_operator`). */
  protected async onOperatorChange(event: Event): Promise<void> {
    const value = (event.target as HTMLSelectElement).value;
    const id = this.detail()?.id;
    if (!id) {
      return;
    }
    await this.runAction(
      () => this.preReservations.assignOperator(id, value || null),
      value ? 'Operador asignado.' : 'La pre-reserva quedó sin operador asignado.',
    );
  }

  /** «Asignarme»: operators and admins take the verification of this pre-reservation. */
  protected async assignToMe(): Promise<void> {
    const userId = this.auth.user()?.id;
    const id = this.detail()?.id;
    if (!userId || !id) {
      return;
    }
    await this.runAction(
      () => this.preReservations.assignOperator(id, userId),
      'Te asignaste la verificación.',
    );
  }

  protected onAddKind(event: Event): void {
    const kind = (event.target as HTMLSelectElement).value === 'addon' ? 'addon' : 'product';
    this.patchAdd({
      kind,
      productId: null,
      addonId: null,
      itemKind: null,
      productHasProvider: false,
      providerName: '',
      providerPhone: '',
      providerEmail: '',
    });
  }

  protected onAddBookable(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    const item = this.addDraft();
    if (!id) {
      this.patchAdd(
        item.kind === 'product'
          ? {
              productId: null,
              itemKind: null,
              productHasProvider: false,
              providerName: '',
              providerPhone: '',
              providerEmail: '',
            }
          : { addonId: null },
      );
      return;
    }
    const bookable = this.bookables().find((option) => option.id === id);
    if (!bookable) {
      return;
    }
    if (item.kind === 'addon') {
      this.patchAdd({ addonId: bookable.id });
      return;
    }
    const provider = bookable.provider && bookable.provider.is_active ? bookable.provider : null;
    this.patchAdd({
      productId: bookable.id,
      itemKind: bookable.kind,
      productHasProvider: provider !== null,
      providerName: provider?.name ?? '',
      providerPhone: provider?.contact_phone ?? '',
      providerEmail: provider?.contact_email ?? '',
    });
  }

  protected onAddDate(field: 'startDate' | 'endDate', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.patchAdd(field === 'startDate' ? { startDate: value } : { endDate: value });
  }

  protected onAddNumber(field: 'adults' | 'children' | 'quantity', event: Event): void {
    const raw = (event.target as HTMLInputElement).valueAsNumber;
    const value = Number.isFinite(raw) ? raw : 0;
    this.patchAdd(
      field === 'adults'
        ? { adults: value }
        : field === 'children'
          ? { children: value }
          : { quantity: value },
    );
  }

  protected onAddProvider(
    field: 'providerName' | 'providerPhone' | 'providerEmail',
    event: Event,
  ): void {
    this.patchAdd({ [field]: (event.target as HTMLInputElement).value });
  }

  protected onAddAlternative(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    this.patchAdd({ alternativeOf: raw === '' ? null : Number(raw) });
  }

  /**
   * Adds the single draft line (US1 helpers): the existing main lines pad the draft list so
   * `alternativeOf` resolves to the row index, which the payload maps to
   * `alternative_of_item_id`.
   */
  protected async addService(): Promise<void> {
    const current = this.detail();
    if (!current) {
      return;
    }
    const targets = this.alternativeTargets(current);
    const draft = this.addDraft();
    // Stand-ins occupy the indexes of the existing main lines; their own issues are filtered out.
    const padded = [...targets.map(() => ({ ...emptyItemDraft(), startDate: this.today })), draft];
    const prefix = `item-${targets.length}.`;
    const issues = validateItemDrafts(padded, this.today)
      .filter((issue) => issue.field === 'items' || issue.field.startsWith(prefix))
      .map((issue) =>
        issue.field.startsWith(prefix)
          ? { ...issue, field: `item-0.${issue.field.slice(prefix.length)}` }
          : issue,
      );
    this.addIssues.set(issues);
    if (issues.length > 0) {
      return;
    }

    const [row] = buildCreatePayload([draft], null).items;
    const { alternative_of: targetIndex, ...line } = row;
    const item: PreReservationAddItemInput = {
      ...line,
      alternative_of_item_id: targetIndex === undefined ? null : (targets[targetIndex]?.id ?? null),
    };

    if (
      await this.runAction(
        () => this.preReservations.addItem(current.id, item),
        `Servicio «${draftLabel(this.bookables(), draft)}» agregado.`,
      )
    ) {
      this.addDraft.set(emptyItemDraft());
      this.addIssues.set([]);
      this.addOpen.set(false);
    }
  }

  protected onOverrideReason(event: Event): void {
    this.overrideReason.set((event.target as HTMLTextAreaElement).value);
  }

  /** Admin-only: records the quotation exception with a mandatory reason (contracts §4). */
  protected async authorizeException(): Promise<void> {
    const current = this.detail();
    if (!current) {
      return;
    }
    const reason = this.overrideReason().trim();
    if (!reason) {
      this.actionError.set(toAppError({ message: 'OVERRIDE_REASON_REQUIRED' }));
      return;
    }
    if (
      await this.runAction(
        () => this.preReservations.authorizeOverride(current.id, reason),
        'Excepción autorizada. Ya se puede cotizar.',
      )
    ) {
      this.overrideReason.set('');
      this.dialog.set(null);
    }
  }

  protected onCancelReason(event: Event): void {
    this.cancelReason.set((event.target as HTMLTextAreaElement).value);
  }

  /** Cancels the pre-reservation with a mandatory reason and a confirmation (contracts §2.2). */
  protected async confirmCancel(): Promise<void> {
    const current = this.detail();
    if (!current) {
      return;
    }
    const reason = this.cancelReason().trim();
    if (!reason) {
      this.actionError.set(toAppError({ message: 'CANCEL_REASON_REQUIRED' }));
      return;
    }
    if (
      await this.runAction(
        () => this.preReservations.cancel(current.id, reason),
        `Pre-reserva ${current.reference} cancelada.`,
      )
    ) {
      this.cancelReason.set('');
      this.dialog.set(null);
    }
  }

  private patchAdd(patch: Partial<PreReservationItemDraft>): void {
    this.addDraft.update((current) => ({ ...current, ...patch }));
  }

  protected eventTransition(event: VerificationEvent): string {
    const from = event.from_status ? AVAILABILITY_STATUS_LABELS[event.from_status] : '—';
    const to = event.to_status ? AVAILABILITY_STATUS_LABELS[event.to_status] : '—';
    return `${from} → ${to}`;
  }

  /** Records the first provider contact on a line (RPC `start_item_verification`). */
  protected async startVerification(item: PreReservationItem): Promise<void> {
    await this.run(item.id, () => this.verifications.start(item.id), 'Gestión iniciada.');
  }

  /** Deploys the shared outcome form under the row. */
  protected openOutcome(item: PreReservationItem): void {
    const current = this.detail();
    if (!current) {
      return;
    }
    if (this.outcomeItem()?.item_id === item.id) {
      this.outcomeItem.set(null);
      return;
    }
    this.outcomeItem.set(toQueueRow(current, item));
  }

  protected onOutcomeSaved(): void {
    this.outcomeItem.set(null);
    this.reload();
  }

  protected closeOutcome(): void {
    this.outcomeItem.set(null);
  }

  /** Promotes an alternative to main, replacing the line it pointed at. */
  protected async promote(item: PreReservationItem): Promise<void> {
    const main = this.detail()?.items.find((line) => line.id === item.alternative_of_item_id);
    const confirmed = await this.confirm.ask({
      title: '¿Promover esta alternativa?',
      message: 'La alternativa pasa a ser el servicio principal y reemplaza a la línea original.',
      details: [
        { label: 'Alternativa', value: `${item.item_label} · ${this.itemDates(item)}` },
        ...(main ? [{ label: 'Reemplaza a', value: main.item_label }] : []),
      ],
      confirmLabel: 'Promover alternativa',
      tone: 'primary',
    });
    if (!confirmed) {
      return;
    }
    await this.run(
      item.id,
      () => this.preReservations.promoteItem(item.id),
      'Alternativa promovida a servicio principal.',
    );
  }

  protected openWithdraw(item: PreReservationItem): void {
    this.withdrawTarget.set(item);
    this.withdrawReason.set('');
    this.openDialog('withdraw');
  }

  protected closeWithdraw(): void {
    this.withdrawTarget.set(null);
    this.withdrawReason.set('');
    this.dialog.set(null);
  }

  protected onWithdrawReason(event: Event): void {
    this.withdrawReason.set((event.target as HTMLTextAreaElement).value);
  }

  /** Withdraws a line with its live alternatives; the reason is mandatory (contracts §4). */
  protected async confirmWithdraw(): Promise<void> {
    const item = this.withdrawTarget();
    if (!item) {
      return;
    }
    const reason = this.withdrawReason().trim();
    if (!reason) {
      this.actionError.set({ code: 'VALIDATION_ERROR', message: 'Indica el motivo del retiro.' });
      return;
    }
    if (
      await this.run(
        item.id,
        () => this.preReservations.withdrawItem(item.id, reason),
        `Línea «${item.item_label}» retirada.`,
      )
    ) {
      this.closeWithdraw();
    }
  }

  /** Runs one row action, surfacing its error and reloading the detail on success. */
  private async run(
    itemId: string,
    action: () => Promise<void>,
    success: string,
  ): Promise<boolean> {
    this.busyItemId.set(itemId);
    this.actionError.set(null);
    try {
      await action();
      this.outcomeItem.set(null);
      this.toast.success(success);
      this.reload();
      return true;
    } catch (failure) {
      this.actionError.set(toAppError(failure));
      return false;
    } finally {
      this.busyItemId.set(null);
    }
  }

  /** Runs a header-level action (assign, add line, exception, cancel); true when it succeeded. */
  private async runAction(action: () => Promise<void>, success: string): Promise<boolean> {
    this.busy.set(true);
    this.actionError.set(null);
    try {
      await action();
      this.outcomeItem.set(null);
      this.withdrawTarget.set(null);
      this.toast.success(success);
      this.reload();
      return true;
    } catch (failure) {
      this.actionError.set(toAppError(failure));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      // `getById` sweeps expired holds first (R-004), so the header shows fresh status.
      const [header, events, metrics] = await Promise.all([
        this.preReservations.getById(id),
        this.loadHistory(id),
        this.loadTimes(id),
      ]);
      // Bookables/operators feed the «Agregar servicio» form and the operator selector.
      await this.loadAux();
      this.detail.set(header);
      if (header) {
        void this.loadQuotations(header);
      }
      if (events !== undefined) {
        this.history.set(events);
      }
      if (metrics !== undefined) {
        this.times.set(metrics);
      }
    } catch (failure) {
      this.loadError.set(toAppError(failure));
      this.detail.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  /** B-23 + timeline: the quotations of this pre-reservation, then the rest of the case. */
  private async loadQuotations(header: PreReservationDetail): Promise<void> {
    const request = ++this.caseRequest;
    let rows: QuotationListRow[] = [];
    try {
      rows = await this.quotationsApi.listForPreReservation(header.id);
      this.quotationsError.set(false);
    } catch {
      this.quotationsError.set(true);
    }
    if (request !== this.caseRequest) {
      return;
    }
    this.quotations.set(rows);
    const loaded = await this.cases.fromPreReservation(
      { id: header.id, reference: header.reference, status: header.status },
      header.request
        ? {
            id: header.request.id,
            reference: header.request.reference,
            status: header.request.status,
          }
        : null,
      rows,
    );
    if (request === this.caseRequest) {
      this.trail.set(buildCaseTrail(loaded.parts, 'pre-reservation'));
    }
  }

  /** Secondary reads (US4): they fail independently and never block the header. */
  private async loadHistory(id: string): Promise<VerificationEvent[] | undefined> {
    try {
      this.historyError.set(null);
      return await this.preReservations.listHistory(id);
    } catch (failure) {
      this.historyError.set(toAppError(failure));
      this.history.set([]);
      return undefined;
    }
  }

  private async loadTimes(id: string): Promise<VerificationTimes | null | undefined> {
    try {
      this.timesError.set(null);
      return await this.preReservations.getTimes(id);
    } catch (failure) {
      this.timesError.set(toAppError(failure));
      this.times.set(null);
      return undefined;
    }
  }

  /** Reference data for «Agregar servicio» and the operator selector; fetched once. */
  private async loadAux(): Promise<void> {
    if (this.auxLoaded) {
      return;
    }
    const [bookables, operators] = await Promise.all([
      this.preReservations.listBookables(),
      this.preReservations.listOperators(),
    ]);
    this.bookables.set(bookables);
    this.operators.set(operators);
    this.auxLoaded = true;
  }
}

/**
 * Projects a detail line onto the queue row shape the shared outcome form expects
 * (the form only reads the item id, label and reference).
 */
function toQueueRow(detail: PreReservationDetail, item: PreReservationItem): VerificationQueueRow {
  const holdMs = item.hold_expires_at ? Date.parse(item.hold_expires_at) : Number.NaN;
  return {
    item_id: item.id,
    organization_id: item.organization_id,
    pre_reservation_id: detail.id,
    reference: detail.reference,
    pre_reservation_status: detail.status,
    is_alternative: item.alternative_of_item_id !== null,
    alternative_of_item_id: item.alternative_of_item_id,
    item_kind: item.item_kind,
    item_label: item.item_label,
    start_date: item.start_date,
    end_date: item.end_date,
    adults: item.adults,
    children: item.children,
    quantity: item.quantity,
    provider_id: item.provider_id,
    provider_name: item.provider_name,
    provider_phone: item.provider_phone,
    provider_email: item.provider_email,
    verification_status: item.verification_status,
    verification_started_at: item.verification_started_at,
    verified_at: item.verified_at,
    verified_by_name: item.verifier?.full_name ?? null,
    provider_contact_person: item.provider_contact_person,
    hold_expires_at: item.hold_expires_at,
    hold_expired: Number.isFinite(holdMs) && holdMs < Date.now(),
    needs_action: item.verification_status === 'pending',
    assigned_operator_id: detail.assigned_operator_id,
    assigned_operator_name: detail.operator?.full_name ?? null,
    customer_first_name: detail.customer?.first_name ?? '',
    customer_last_name: detail.customer?.last_name ?? null,
    customer_is_anonymized: detail.customer?.is_anonymized ?? false,
    item_created_at: item.created_at,
  };
}

/** Name of the product or add-on picked in the «Agregar servicio» draft, for the toast. */
function draftLabel(bookables: readonly BookableOption[], draft: PreReservationItemDraft): string {
  const id = draft.kind === 'product' ? draft.productId : draft.addonId;
  return bookables.find((option) => option.id === id)?.name ?? 'nuevo';
}
