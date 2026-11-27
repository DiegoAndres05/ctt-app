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
import { AuthService } from '../../../../core/auth/services/auth.service';
import { customerDisplayName } from '../../../../core/customers/models/customer.model';
import {
  REQUEST_CHANNEL_LABELS,
  availableStatusActions,
  isRequestClosed,
  type InboundMessage,
  type ManualRequestStatus,
  type RequestDetail,
} from '../../../../core/customers/models/request.model';
import type { PreReservationListRow } from '../../../../core/pre-reservations/models/pre-reservation.model';
import { PreReservationService } from '../../../../core/pre-reservations/services/pre-reservation.service';
import {
  RequestService,
  type AssigneeOption,
} from '../../../../core/customers/services/request.service';
import { toAppError, type AppError } from '../../../../core/error/error-handler';
import { AlertComponent } from '../../../../shared/components/alert/alert.component';
import { SpinnerComponent } from '../../../../shared/components/spinner/spinner.component';
import { NotesSectionComponent } from '../../shared/notes-section.component';
import { BackLinkComponent } from '../../../../shared/components/back-link/back-link.component';
import { formatCalendarDay, AppDatePipe } from '../../../../shared/format/dates';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { DERIVED_BADGES } from '../../../../shared/components/status-badge/status-badge.model';
import { ActionMenuComponent } from '../../../../shared/components/action-menu/action-menu.component';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { buildCaseTrail, type CaseNode } from '../../shared/case-trail';
import { CaseTrailService } from '../../shared/case-trail.service';
import { CaseTimelineComponent } from '../../shared/case-timeline.component';
import {
  canCreatePreReservation as canCreatePreReservationFor,
  requestPrimaryAction,
} from '../../shared/primary-action';

@Component({
  selector: 'app-request-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActionMenuComponent,
    CaseTimelineComponent,
    ConfirmDialogComponent,
    PageHeaderComponent,
    BackLinkComponent,
    RouterLink,
    AlertComponent,
    SpinnerComponent,
    NotesSectionComponent,
    AppDatePipe,
    StatusBadgeComponent,
  ],
  template: `
    <div class="stack">
      @if (loading() && !request()) {
        <app-back-link to="/sales/requests" label="Volver a solicitudes" />
        <app-spinner label="Cargando solicitud…" />
      } @else if (loadError(); as failure) {
        <app-back-link to="/sales/requests" label="Volver a solicitudes" />
        <app-alert kind="error">{{ failure.message }}</app-alert>
      } @else if (request(); as current) {
        @if (deduplicated()) {
          <app-alert kind="info">Ya existía una solicitud igual; se abrió la existente.</app-alert>
        }

        <app-page-header
          eyebrow="Solicitud"
          [title]="current.reference"
          backTo="/sales/requests"
          backLabel="Volver a solicitudes"
        >
          <app-status-badge pageBadges domain="request" [status]="current.status" />
          @if (current.contact_review_required) {
            <app-status-badge
              pageBadges
              [label]="derived.contactReview.label"
              [tone]="derived.contactReview.tone"
            />
          }
          <p pageMeta class="meta-line">
            <span>{{ channelLabel(current.channel) }}</span>
            <span>Recibida {{ current.created_at | appDate: 'datetime' }}</span>
            <span>
              Cliente:
              <a [routerLink]="['/sales/customers', current.customer_id]">{{ name(current) }}</a>
            </span>
            <span>Responsable: {{ current.assignee?.full_name || 'sin asignar' }}</span>
          </p>
          <div pageActions class="page-actions">
            @if (primary(); as action) {
              @if (action.id === 'request.create-pre-reservation') {
                <a
                  class="primary button-link"
                  routerLink="/sales/pre-reservations/new"
                  [queryParams]="{ requestId: current.id }"
                >
                  {{ action.label }}
                </a>
              } @else if (singlePreReservation(); as only) {
                <a class="primary button-link" [routerLink]="['/sales/pre-reservations', only.id]">
                  {{ action.label }} {{ only.reference }}
                </a>
              } @else {
                <button type="button" class="primary" (click)="showPreReservations()">
                  {{ action.label }}
                </button>
              }
            }
          </div>
          @if (hasMenu()) {
            <app-action-menu pageActions>
              @if (actions().includes('in_review')) {
                <button type="button" class="menu-item" [disabled]="busy()" (click)="setReview()">
                  Pasar a En gestión
                </button>
              }
              @if (primary()?.id === 'request.view-pre-reservations' && canCreatePreReservation()) {
                <a
                  class="menu-item"
                  routerLink="/sales/pre-reservations/new"
                  [queryParams]="{ requestId: current.id }"
                >
                  Crear otra pre-reserva
                </a>
              }
            </app-action-menu>
          }
          @if (trail().length > 0) {
            <app-case-timeline pageTimeline [nodes]="trail()" />
          }
        </app-page-header>

        @if (actionError(); as failure) {
          @if (!discardOpen()) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          }
        }

        <div class="detail-layout">
          <div>
            <section class="section">
              <h2>Resumen</h2>
              <dl class="facts">
                <div>
                  <dt>Canal</dt>
                  <dd>{{ channelLabel(current.channel) }}</dd>
                </div>
                <div>
                  <dt>Recibida</dt>
                  <dd>{{ current.created_at | appDate: 'datetime' }}</dd>
                </div>
                <div>
                  <dt>Fechas de viaje</dt>
                  <dd>{{ travelDates(current) }}</dd>
                </div>
                <div>
                  <dt>Viajeros</dt>
                  <dd>Adultos: {{ current.adults }} · Niños: {{ current.children }}</dd>
                </div>
                <div>
                  <dt>Consentimiento registrado</dt>
                  <dd>{{ current.privacy_consent_at ? 'Sí' : 'No' }}</dd>
                </div>
                <div>
                  <dt>Página de origen</dt>
                  <dd>{{ current.source_page || '—' }}</dd>
                </div>
              </dl>
            </section>

            <section class="section">
              <h2>Intereses</h2>
              @if (current.items.length === 0) {
                <p>—</p>
              } @else {
                <ul>
                  @for (item of current.items; track item.id) {
                    <li>
                      {{ item.product?.name || item.free_text || '—' }}
                      · cantidad {{ item.quantity }}
                      @if (item.public_slug) {
                        · {{ item.public_slug }}
                      }
                    </li>
                  }
                </ul>
              }
            </section>

            <section class="section">
              <h2>Requerimientos del cliente</h2>
              <p>{{ current.special_requirements || '—' }}</p>
            </section>

            @if (current.channel === 'whatsapp') {
              <section class="section">
                <h2>Conversación</h2>
                @if (messages().length === 0) {
                  <p>No hay mensajes recibidos por WhatsApp para esta solicitud.</p>
                } @else {
                  <ul class="messages">
                    @for (message of messages(); track message.id) {
                      <li>
                        <strong>{{ message.profile_name || 'Contacto WhatsApp' }}</strong>
                        <time [attr.datetime]="message.provider_timestamp">
                          {{ message.provider_timestamp | appDate: 'datetime' }}
                        </time>
                        <p>{{ message.body }}</p>
                      </li>
                    }
                  </ul>
                }
              </section>
            }

            <section class="section" aria-labelledby="pre-reservations-title">
              <h2 id="pre-reservations-title" tabindex="-1">Pre-reservas</h2>
              @if (preReservationsError(); as failure) {
                <app-alert kind="error">{{ failure }}</app-alert>
              } @else if (linkedPreReservations().length === 0) {
                <p>Esta solicitud todavía no tiene pre-reservas.</p>
              } @else {
                <div class="table-wrap">
                  <table class="data">
                    <thead>
                      <tr>
                        <th scope="col">Referencia</th>
                        <th scope="col">Estado</th>
                        <th scope="col">Creada</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (preReservation of linkedPreReservations(); track preReservation.id) {
                        <tr>
                          <td>
                            <a [routerLink]="['/sales/pre-reservations', preReservation.id]">
                              {{ preReservation.reference }}
                            </a>
                          </td>
                          <td>
                            <app-status-badge
                              domain="pre-reservation"
                              [status]="preReservation.status"
                            />
                          </td>
                          <td>{{ preReservation.created_at | appDate: 'datetime' }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
              @if (!canCreatePreReservation()) {
                <p class="hint">
                  No se pueden crear pre-reservas: la solicitud está descartada o el cliente fue
                  anonimizado.
                </p>
              }
            </section>
          </div>

          <aside>
            <section class="section">
              <h2>Cliente</h2>
              <p>
                <a [routerLink]="['/sales/customers', current.customer_id]">{{ name(current) }}</a>
              </p>
              <p>Correo: {{ current.customer.email || '—' }}</p>
              <p>Teléfono: {{ current.customer.phone_e164 || '—' }}</p>
              @if (current.contact_review_required) {
                <app-alert kind="warning">
                  Datos de contacto a revisar.
                  @if (current.submitted_contact; as submitted) {
                    {{ submitted.first_name }}
                    {{ submitted.last_name }}
                    {{ submitted.email }}
                    {{ submitted.phone_e164 }}
                  }
                </app-alert>
              }
            </section>

            <section class="section" [class.is-disabled]="closed()">
              <h2>Gestión</h2>
              <p>Responsable: {{ current.assignee?.full_name || '—' }}</p>
              @if (!closed()) {
                <label for="assignee">Asignar a</label>
                <select id="assignee" (change)="onAssign($event)" [disabled]="busy()">
                  <option value="">Sin asignar</option>
                  @for (person of assignees(); track person.id) {
                    <option [value]="person.id" [selected]="person.id === current.assigned_to">
                      {{ person.full_name }}
                    </option>
                  }
                </select>
                <div class="actions">
                  <button type="button" (click)="assignToMe()" [disabled]="busy()">
                    Asignarme
                  </button>
                </div>
              }
            </section>

            <app-notes-section [target]="{ requestId: current.id }" />
          </aside>
        </div>

        @if (actions().includes('discarded')) {
          <section class="section danger-zone" aria-labelledby="request-danger-title">
            <h2 id="request-danger-title">Zona de peligro</h2>
            <div class="danger-row">
              <div>
                <p class="danger-title">Descartar solicitud</p>
                <p class="hint">Queda cerrada y ya no admite pre-reservas.</p>
              </div>
              <button type="button" class="danger" (click)="openDiscard()" [disabled]="busy()">
                Descartar…
              </button>
            </div>
          </section>
        }

        <app-confirm-dialog
          [open]="discardOpen()"
          [title]="'¿Descartar la solicitud ' + current.reference + '?'"
          confirmLabel="Descartar solicitud"
          cancelLabel="Volver sin descartar"
          [busy]="busy()"
          [confirmDisabled]="!discardReason().trim()"
          (confirmed)="discard()"
          (dismissed)="discardOpen.set(false)"
        >
          <dl class="facts">
            <div>
              <dt>Cliente</dt>
              <dd>{{ name(current) }}</dd>
            </div>
            <div>
              <dt>Estado actual</dt>
              <dd><app-status-badge domain="request" [status]="current.status" /></dd>
            </div>
          </dl>
          @if (actionError(); as failure) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          }
          <p>La solicitud queda cerrada y ya no admite pre-reservas.</p>
          <div class="field">
            <label class="req" for="discard-reason">Motivo del descarte</label>
            <textarea
              id="discard-reason"
              rows="3"
              [value]="discardReason()"
              (input)="onReason($event)"
            ></textarea>
          </div>
        </app-confirm-dialog>
      } @else {
        <app-back-link to="/sales/requests" label="Volver a solicitudes" />
        <p>No encontramos esta solicitud.</p>
      }
    </div>
  `,
  styles: `
    .stack {
      display: grid;
      gap: 0.85rem;
    }

    h2[tabindex='-1']:focus {
      outline: none;
    }

    .messages {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.75rem;
    }
  `,
})
export class RequestDetailComponent {
  private readonly requests = inject(RequestService);
  private readonly preReservations = inject(PreReservationService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly cases = inject(CaseTrailService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly loadError = signal<AppError | null>(null);
  protected readonly actionError = signal<AppError | null>(null);
  protected readonly request = signal<RequestDetail | null>(null);
  protected readonly messages = signal<InboundMessage[]>([]);
  protected readonly assignees = signal<AssigneeOption[]>([]);
  protected readonly discardReason = signal('');
  protected readonly deduplicated = signal(readDeduplicated());
  protected readonly linkedPreReservations = signal<PreReservationListRow[]>([]);
  protected readonly preReservationsError = signal<string | null>(null);
  protected readonly derived = DERIVED_BADGES;
  protected readonly discardOpen = signal(false);
  protected readonly trail = signal<CaseNode[]>([]);
  /** Header primary (audit §8.7). */
  protected readonly primary = computed(() => {
    const current = this.request();
    return current
      ? requestPrimaryAction({
          status: current.status,
          customerAnonymized: current.customer.is_anonymized,
          preReservationCount: this.linkedPreReservations().length,
        })
      : null;
  });
  /** «Ver pre-reserva» goes straight to it when there is only one. */
  protected readonly singlePreReservation = computed(() => {
    const rows = this.linkedPreReservations();
    return rows.length === 1 ? rows[0] : null;
  });
  protected readonly hasMenu = computed(
    () =>
      this.actions().includes('in_review') ||
      (this.primary()?.id === 'request.view-pre-reservations' && this.canCreatePreReservation()),
  );
  private caseRequest = 0;
  protected readonly channelLabel = (channel: RequestDetail['channel']) =>
    REQUEST_CHANNEL_LABELS[channel];

  constructor() {
    effect(() => {
      const id = this.id();
      void this.load(id);
    });
    void this.loadAssignees();
  }

  protected closed(): boolean {
    const current = this.request();
    return current ? isRequestClosed(current.status) : false;
  }

  /** The «Crear pre-reserva» CTA: open requests with a real (non-anonymized) customer. */
  protected canCreatePreReservation(): boolean {
    const current = this.request();
    return current
      ? canCreatePreReservationFor({
          status: current.status,
          customerAnonymized: current.customer.is_anonymized,
        })
      : false;
  }

  protected showPreReservations(): void {
    const heading = document.getElementById('pre-reservations-title');
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }

  protected openDiscard(): void {
    this.actionError.set(null);
    this.discardOpen.set(true);
  }

  protected actions(): ManualRequestStatus[] {
    const current = this.request();
    return current ? availableStatusActions(current.status) : [];
  }

  protected name(current: RequestDetail): string {
    return customerDisplayName(current.customer);
  }

  protected travelDates(current: RequestDetail): string {
    const start = formatCalendarDay(current.travel_start_date);
    const end = formatCalendarDay(current.travel_end_date);
    if (start === '—' && end === '—') {
      return '—';
    }
    if (end === '—') {
      return start;
    }
    if (start === '—') {
      return end;
    }
    return `${start} – ${end}`;
  }

  protected async onAssign(event: Event): Promise<void> {
    const value = (event.target as HTMLSelectElement).value;
    await this.run(
      () => this.requests.assign(this.id(), value || null),
      value ? 'Responsable asignado.' : 'La solicitud quedó sin responsable.',
    );
  }

  protected async assignToMe(): Promise<void> {
    const userId = this.auth.user()?.id;
    if (!userId) {
      return;
    }
    await this.run(() => this.requests.assign(this.id(), userId), 'Te asignaste la solicitud.');
  }

  protected async setReview(): Promise<void> {
    await this.run(
      () => this.requests.setStatus(this.id(), 'in_review'),
      'La solicitud pasó a «En gestión».',
    );
  }

  protected onReason(event: Event): void {
    this.discardReason.set((event.target as HTMLTextAreaElement).value);
  }

  protected async discard(): Promise<void> {
    const reason = this.discardReason().trim();
    if (!reason) {
      this.actionError.set(toAppError({ message: 'DISCARD_REASON_REQUIRED' }));
      return;
    }
    if (
      await this.run(
        () => this.requests.setStatus(this.id(), 'discarded', reason),
        'Solicitud descartada.',
      )
    ) {
      this.discardOpen.set(false);
      this.discardReason.set('');
    }
  }

  private async run(action: () => Promise<void>, success: string): Promise<boolean> {
    this.busy.set(true);
    this.actionError.set(null);
    try {
      await action();
      this.toast.success(success);
      await this.load(this.id());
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
      const detail = await this.requests.getById(id);
      this.request.set(detail);
      if (detail?.channel === 'whatsapp') {
        this.messages.set(await this.requests.listMessages(id));
      } else {
        this.messages.set([]);
      }
      await this.loadPreReservations(id);
    } catch (failure) {
      this.loadError.set(toAppError(failure));
    } finally {
      this.loading.set(false);
    }
  }

  private async loadPreReservations(id: string): Promise<void> {
    try {
      const rows = await this.preReservations.listForRequest(id);
      this.linkedPreReservations.set(rows);
      this.preReservationsError.set(null);
      void this.loadCase(rows);
    } catch (failure) {
      // Secondary read: the request detail stays usable even if this one fails.
      this.linkedPreReservations.set([]);
      this.preReservationsError.set(toAppError(failure).message);
    }
  }

  /** Secondary read: the timeline never blocks the request. */
  private async loadCase(rows: PreReservationListRow[]): Promise<void> {
    const current = this.request();
    if (!current) {
      return;
    }
    const request = ++this.caseRequest;
    const loaded = await this.cases.fromRequest(
      { id: current.id, reference: current.reference, status: current.status },
      rows,
    );
    if (request === this.caseRequest) {
      this.trail.set(buildCaseTrail(loaded.parts, 'request'));
    }
  }

  private async loadAssignees(): Promise<void> {
    try {
      this.assignees.set(await this.requests.listAssignees());
    } catch (failure) {
      this.actionError.set(toAppError(failure));
    }
  }
}

function readDeduplicated(): boolean {
  const state = history.state as { deduplicated?: boolean } | null;
  return Boolean(state?.deduplicated);
}
