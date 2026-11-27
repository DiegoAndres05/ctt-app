import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { hasRoleAtLeast } from '../../../../core/auth/models/user.model';
import { AuthService } from '../../../../core/auth/services/auth.service';
import {
  DOCUMENT_TYPE_LABELS,
  customerDisplayName,
  type Customer,
  type DocumentType,
} from '../../../../core/customers/models/customer.model';
import {
  REQUEST_CHANNEL_LABELS,
  REQUEST_STATUS_LABELS,
  type RequestListRow,
} from '../../../../core/customers/models/request.model';
import { CustomerService } from '../../../../core/customers/services/customer.service';
import { RequestService } from '../../../../core/customers/services/request.service';
import { toAppError, type AppError } from '../../../../core/error/error-handler';
import { AlertComponent } from '../../../../shared/components/alert/alert.component';
import { SpinnerComponent } from '../../../../shared/components/spinner/spinner.component';
import type { UnsavedChangesHost } from '../../../../shared/components/unsaved-changes.guard';
import { NotesSectionComponent } from '../../shared/notes-section.component';
import { BackLinkComponent } from '../../../../shared/components/back-link/back-link.component';
import { AppDatePipe } from '../../../../shared/format/dates';
import { ConfirmService } from '../../../../shared/components/confirm-dialog/confirm.service';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { ToastService } from '../../../../shared/components/toast/toast.service';

interface CustomerDraft {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  countryCode: string;
  documentType: string;
  documentNumber: string;
}

const DOCUMENT_TYPES = Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[];

@Component({
  selector: 'app-customer-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BackLinkComponent,
    RouterLink,
    FormField,
    AlertComponent,
    SpinnerComponent,
    NotesSectionComponent,
    AppDatePipe,
    PageHeaderComponent,
    StatusBadgeComponent,
  ],
  template: `
    <div class="stack">
      @if (loading()) {
        <app-back-link to="/sales/customers" label="Volver a clientes" />
        <app-spinner label="Cargando cliente…" />
      } @else if (loadError(); as failure) {
        <app-back-link to="/sales/customers" label="Volver a clientes" />
        <app-alert kind="error">{{ failure.message }}</app-alert>
      } @else if (customer(); as current) {
        <app-page-header
          eyebrow="Cliente"
          [title]="display()"
          backTo="/sales/customers"
          backLabel="Volver a clientes"
        >
          @if (current.is_anonymized) {
            <app-status-badge pageBadges label="Anonimizado" tone="muted" />
          }
          <p pageMeta>
            {{ history().length }} {{ history().length === 1 ? 'solicitud' : 'solicitudes' }}
          </p>
        </app-page-header>

        @if (current.is_anonymized) {
          <app-alert kind="info">Este cliente fue anonimizado.</app-alert>
        }
        @if (error(); as failure) {
          <app-alert kind="error">{{ failure.message }}</app-alert>
        }

        <form (submit)="onSave($event)" novalidate>
          <section
            class="section"
            [class.incomplete]="contactInvalid"
            [class.is-disabled]="locked()"
          >
            <h2>Datos de contacto</h2>
            @if (locked()) {
              <dl class="facts">
                <div>
                  <dt>Nombre</dt>
                  <dd>{{ draft().firstName }}</dd>
                </div>
                <div>
                  <dt>Apellido</dt>
                  <dd>{{ draft().lastName || '—' }}</dd>
                </div>
                <div>
                  <dt>Correo</dt>
                  <dd>{{ draft().email || '—' }}</dd>
                </div>
                <div>
                  <dt>Teléfono</dt>
                  <dd>{{ draft().phone || '—' }}</dd>
                </div>
                <div>
                  <dt>País</dt>
                  <dd>{{ draft().countryCode || '—' }}</dd>
                </div>
              </dl>
            } @else {
              <div class="form-grid">
                <div class="field req">
                  <label for="first-name">Nombre</label>
                  <input id="first-name" type="text" [formField]="customerForm.firstName" />
                </div>
                <div class="field">
                  <label for="last-name">Apellido</label>
                  <input id="last-name" type="text" [formField]="customerForm.lastName" />
                </div>
                <div class="field" [class.has-error]="contactInvalid">
                  <label for="email">Correo</label>
                  <input id="email" type="email" [formField]="customerForm.email" />
                </div>
                <div class="field" [class.has-error]="contactInvalid">
                  <label for="phone">Teléfono</label>
                  <input id="phone" type="tel" [formField]="customerForm.phone" />
                </div>
                <div class="field">
                  <label for="country">País</label>
                  <input id="country" type="text" [formField]="customerForm.countryCode" />
                </div>
              </div>
              @if (contactInvalid) {
                <p class="field-error">Ingresa correo o teléfono.</p>
              } @else {
                <p class="hint">Necesitamos al menos un correo o un teléfono.</p>
              }
            }
          </section>

          <section class="section" [class.is-disabled]="locked()">
            <h2>Documento</h2>
            @if (locked()) {
              <dl class="facts">
                <div>
                  <dt>Tipo</dt>
                  <dd>{{ draft().documentType ? documentLabel(draft().documentType) : '—' }}</dd>
                </div>
                <div>
                  <dt>Número</dt>
                  <dd>{{ draft().documentNumber || '—' }}</dd>
                </div>
              </dl>
            } @else {
              <div class="form-grid">
                <div class="field">
                  <label for="document-type">Tipo</label>
                  <select id="document-type" [formField]="customerForm.documentType">
                    <option value="">Sin documento</option>
                    @for (type of documentTypes; track type) {
                      <option [value]="type">{{ documentLabel(type) }}</option>
                    }
                  </select>
                </div>
                <div class="field">
                  <label for="document-number">Número</label>
                  <input
                    id="document-number"
                    type="text"
                    [formField]="customerForm.documentNumber"
                  />
                </div>
              </div>
            }
          </section>

          @if (!locked()) {
            <div class="form-actions">
              <button class="primary" type="submit" [disabled]="saving()">
                {{ saving() ? 'Guardando…' : 'Guardar cambios' }}
              </button>
            </div>
          }
        </form>

        <section class="section">
          <h2>Historial de solicitudes</h2>
          @if (history().length === 0) {
            <p>Este cliente todavía no tiene solicitudes.</p>
          } @else {
            <div class="table-wrap">
              <table class="data">
                <thead>
                  <tr>
                    <th>Referencia</th>
                    <th>Canal</th>
                    <th>Estado</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of history(); track row.id) {
                    <tr>
                      <td>
                        <a [routerLink]="['/sales/requests', row.id]">{{ row.reference }}</a>
                      </td>
                      <td>{{ channelLabel(row.channel) }}</td>
                      <td>{{ statusLabel(row.status) }}</td>
                      <td>{{ row.created_at | appDate: 'datetime' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
          @if (!current.is_anonymized) {
            <a
              class="button-link"
              [routerLink]="['/sales/requests/new']"
              [queryParams]="{ customerId: current.id }"
            >
              Nueva solicitud para este cliente
            </a>
          }
        </section>

        <app-notes-section [target]="{ customerId: current.id }" [readOnly]="locked()" />

        @if (canAnonymize()) {
          <section class="section danger-zone" aria-labelledby="customer-danger-title">
            <h2 id="customer-danger-title">Zona de peligro · Privacidad</h2>
            <p class="hint">
              Anonimizar borra el nombre, el contacto y los textos que escribió el cliente. El
              historial comercial se conserva. Esta acción no se puede deshacer.
            </p>
            <div class="field">
              <label class="req" for="anonymize-reason">Motivo</label>
              <textarea
                id="anonymize-reason"
                rows="2"
                [value]="reason()"
                (input)="onReason($event)"
              ></textarea>
            </div>
            <div class="actions">
              <button type="button" class="danger" (click)="anonymize()" [disabled]="saving()">
                Anonimizar cliente…
              </button>
            </div>
          </section>
        }
      } @else {
        <app-back-link to="/sales/customers" label="Volver a clientes" />
        <p>No encontramos este cliente.</p>
      }
    </div>
  `,
  styles: `
    .stack,
    form {
      display: grid;
      gap: 0.85rem;
    }
  `,
})
export class CustomerDetailComponent implements UnsavedChangesHost {
  private readonly customers = inject(CustomerService);
  private readonly requests = inject(RequestService);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly id = input.required<string>();

  protected readonly documentTypes = DOCUMENT_TYPES;
  protected readonly documentLabel = (type: string) =>
    DOCUMENT_TYPE_LABELS[type as DocumentType] ?? type;
  protected readonly channelLabel = (channel: RequestListRow['channel']) =>
    REQUEST_CHANNEL_LABELS[channel];
  protected readonly statusLabel = (status: RequestListRow['status']) =>
    REQUEST_STATUS_LABELS[status];
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<AppError | null>(null);
  protected readonly error = signal<AppError | null>(null);
  protected readonly customer = signal<Customer | null>(null);
  protected readonly history = signal<RequestListRow[]>([]);
  protected readonly reason = signal('');
  protected readonly showContactError = signal(false);
  protected readonly draft = signal<CustomerDraft>(emptyDraft());
  protected readonly customerForm = form(this.draft);
  private baseline = '';
  private allowLeave = false;

  constructor() {
    effect(() => {
      const id = this.id();
      void this.load(id);
    });
  }

  protected get contactInvalid(): boolean {
    return this.showContactError() && !this.draft().email.trim() && !this.draft().phone.trim();
  }

  protected locked(): boolean {
    return Boolean(this.customer()?.is_anonymized);
  }

  protected canAnonymize(): boolean {
    return hasRoleAtLeast(this.auth.role(), 'admin') && !this.locked();
  }

  protected display(): string {
    const current = this.customer();
    return current ? customerDisplayName(current) : '';
  }

  hasUnsavedChanges(): boolean {
    if (this.allowLeave || this.locked()) {
      return false;
    }
    return JSON.stringify(this.draft()) !== this.baseline;
  }

  protected onReason(event: Event): void {
    this.reason.set((event.target as HTMLTextAreaElement).value);
  }

  protected async onSave(event: Event): Promise<void> {
    event.preventDefault();
    if (this.locked()) {
      return;
    }
    if (!this.draft().email.trim() && !this.draft().phone.trim()) {
      this.showContactError.set(true);
      return;
    }
    this.showContactError.set(false);
    this.saving.set(true);
    this.error.set(null);
    try {
      const updated = await this.customers.update(this.id(), {
        first_name: this.draft().firstName.trim(),
        last_name: emptyToNull(this.draft().lastName),
        email: emptyToNull(this.draft().email),
        phone: emptyToNull(this.draft().phone),
        country_code: emptyToNull(this.draft().countryCode.trim().toUpperCase()),
        document_type: (this.draft().documentType || null) as DocumentType | null,
        document_number: emptyToNull(this.draft().documentNumber),
      });
      this.apply(updated);
      this.toast.success('Cambios del cliente guardados.');
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.saving.set(false);
    }
  }

  protected async anonymize(): Promise<void> {
    const reason = this.reason().trim();
    if (!reason) {
      this.error.set(toAppError({ message: 'VALIDATION_ERROR' }));
      return;
    }
    const confirmed = await this.confirm.ask({
      title: '¿Anonimizar este cliente?',
      message:
        'Se borran el nombre, el contacto y los textos que escribió. El historial comercial se conserva. No se puede deshacer.',
      details: [
        { label: 'Cliente', value: this.display() },
        { label: 'Solicitudes', value: String(this.history().length) },
        { label: 'Motivo', value: reason },
      ],
      confirmLabel: 'Anonimizar cliente',
      tone: 'danger',
    });
    if (!confirmed) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.customers.anonymize(this.id(), reason);
      this.toast.success('Cliente anonimizado.');
      this.allowLeave = true;
      await this.load(this.id());
      this.allowLeave = false;
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.saving.set(false);
    }
  }

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const customer = await this.customers.getById(id);
      this.customer.set(customer);
      if (customer) {
        this.apply(customer);
        const page = await this.requests.listPage({ customerId: id, page: 1 });
        this.history.set(page.rows);
      }
    } catch (failure) {
      this.loadError.set(toAppError(failure));
    } finally {
      this.loading.set(false);
    }
  }

  private apply(customer: Customer): void {
    this.customer.set(customer);
    this.draft.set({
      firstName: customer.first_name,
      lastName: customer.last_name ?? '',
      email: customer.email ?? '',
      phone: customer.phone_e164 ?? '',
      countryCode: (customer.country_code ?? '').trim(),
      documentType: customer.document_type ?? '',
      documentNumber: customer.document_number ?? '',
    });
    this.baseline = JSON.stringify(this.draft());
  }
}

function emptyDraft(): CustomerDraft {
  return {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    countryCode: '',
    documentType: '',
    documentNumber: '',
  };
}

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}
