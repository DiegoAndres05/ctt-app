import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { hasRoleAtLeast } from '../../../../core/auth/models/user.model';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { todayLocal } from '../../../../core/dates/today-local';
import { toAppError, type AppError } from '../../../../core/error/error-handler';
import {
  ID_DOCUMENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  RESERVATION_OPS_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  isReservationTerminal,
  publicVoucherUrl,
  type PaymentMethod,
  type ReservationDetail,
  type ReservationItem,
  type ReservationPassengerInput,
  type ReservationStatus,
} from '../../../../core/reservations/models/reservation.model';
import { formatProviderOrder } from '../../../../core/reservations/provider-order-text';
import { ReservationService } from '../../../../core/reservations/services/reservation.service';
import { AlertComponent } from '../../../../shared/components/alert/alert.component';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SpinnerComponent } from '../../../../shared/components/spinner/spinner.component';
import { BackLinkComponent } from '../../../../shared/components/back-link/back-link.component';

@Component({
  selector: 'app-reservation-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackLinkComponent, DatePipe, AlertComponent, ConfirmDialogComponent, SpinnerComponent],
  template: `
    <div class="stack">
      <app-back-link to="/sales/reservations" label="Volver a reservas" />

      @if (loading()) {
        <app-spinner label="Cargando reserva…" />
      } @else if (detail(); as current) {
        <header class="page-head">
          <h1>{{ current.reference }}</h1>
          <p>
            {{ statusLabel(current.status) }} · v{{ current.version_number }} ·
            {{ current.travel_start_date | date: 'mediumDate' }}
            @if (current.travel_end_date) {
              – {{ current.travel_end_date | date: 'mediumDate' }}
            }
          </p>
        </header>

        @if (error(); as failure) {
          <app-alert kind="error">{{ failure.message }}</app-alert>
        }
        @if (notice(); as text) {
          <app-alert kind="success">{{ text }}</app-alert>
        }

        <section class="section">
          <h2>Resumen</h2>
          <dl class="facts">
            <div>
              <dt>Total</dt>
              <dd>{{ current.total }} {{ current.currency }}</dd>
            </div>
            <div>
              <dt>Pagado</dt>
              <dd>{{ current.paid_total }} {{ current.currency }}</dd>
            </div>
            <div>
              <dt>Saldo</dt>
              <dd>{{ current.balance }} {{ current.currency }}</dd>
            </div>
          </dl>
          @if (
            canOperate() && (current.status === 'confirmed' || current.status === 'in_progress')
          ) {
            <div class="form-actions">
              @if (current.status === 'confirmed') {
                <button
                  class="primary"
                  type="button"
                  (click)="onTransition('in_progress')"
                  [disabled]="saving()"
                >
                  Pasar a en ejecución
                </button>
              }
              @if (current.status === 'in_progress') {
                <button
                  class="primary"
                  type="button"
                  (click)="onTransition('completed')"
                  [disabled]="saving()"
                >
                  Completar
                </button>
              }
            </div>
          }
        </section>

        <section class="section">
          <h2>Pasajeros</h2>
          <ul class="plain-list">
            @for (pax of current.passengers; track pax.id) {
              <li>
                {{ pax.first_name }} {{ pax.last_name }} · {{ documentLabel(pax.document_type) }}
                {{ pax.document_number }}
              </li>
            }
          </ul>
        </section>

        <section class="section">
          <h2>Servicios</h2>
          @for (item of current.items; track item.id) {
            <article class="service">
              <h3>{{ item.item_label }}</h3>
              <p class="meta">
                {{ item.start_date | date: 'mediumDate' }} · {{ opsLabel(item.ops_status) }}
              </p>
              @if (canOperate()) {
                <div class="actions">
                  <button type="button" (click)="onCopyOrder(item)" [disabled]="saving()">
                    Copiar orden
                  </button>
                  <button type="button" (click)="onMarkSent(item.id)" [disabled]="saving()">
                    Marcar enviada
                  </button>
                </div>
                <div class="form-grid compact reassign">
                  <div class="field">
                    <label [for]="'reassign-provider-' + item.id">Nuevo proveedor</label>
                    <select
                      [id]="'reassign-provider-' + item.id"
                      (change)="reassignTarget.set($any($event.target).value)"
                    >
                      <option value="">—</option>
                      @for (provider of providers(); track provider.id) {
                        <option [value]="provider.id">{{ provider.name }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label [for]="'reassign-reason-' + item.id">Motivo de reasignación</label>
                    <input
                      [id]="'reassign-reason-' + item.id"
                      [value]="reassignReason()"
                      (input)="reassignReason.set($any($event.target).value)"
                    />
                  </div>
                  <div class="field align-end">
                    <button type="button" (click)="onReassign(item.id)" [disabled]="saving()">
                      Reasignar
                    </button>
                  </div>
                </div>
              }
            </article>
          }
        </section>

        @if (!isTerminal()) {
          <section class="section">
            <h2>Nueva versión (fechas)</h2>
            <p class="hint">
              Se conserva el total y los pagos de la familia. No edite la versión actual.
            </p>
            <div class="form-grid">
              @for (item of versionItems(); track item.id; let i = $index) {
                <div class="field">
                  <label [for]="'version-start-' + item.id">{{ item.item_label }} · inicio</label>
                  <input
                    type="date"
                    [id]="'version-start-' + item.id"
                    [value]="item.start_date"
                    (input)="patchItemDate(i, 'start_date', $any($event.target).value)"
                  />
                </div>
              }
            </div>
            <div class="form-actions">
              <button type="button" (click)="onNewVersion()" [disabled]="saving()">
                Crear versión
              </button>
            </div>
          </section>
        }

        <section class="section">
          <h2>Abono extra</h2>
          <div class="form-grid">
            <div class="field">
              <label for="pay-amount">Monto ({{ current.currency }})</label>
              <input
                id="pay-amount"
                type="number"
                min="0.01"
                step="0.01"
                [value]="payAmount()"
                (input)="payAmount.set($any($event.target).value)"
              />
            </div>
            <div class="field">
              <label for="pay-on">Fecha de pago</label>
              <input
                id="pay-on"
                type="date"
                [value]="payOn()"
                (input)="payOn.set($any($event.target).value)"
              />
            </div>
            <div class="field">
              <label for="pay-method">Método</label>
              <select
                id="pay-method"
                [value]="payMethod()"
                (change)="payMethod.set($any($event.target).value)"
              >
                @for (option of methods; track option) {
                  <option [value]="option">{{ methodLabel(option) }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label for="pay-ref">Referencia</label>
              <input
                id="pay-ref"
                [value]="payRef()"
                (input)="payRef.set($any($event.target).value)"
              />
            </div>
            <div class="field span-all">
              <label for="pay-receipt">Comprobante</label>
              <input id="pay-receipt" type="file" (change)="onReceipt($event)" />
            </div>
          </div>
          <div class="form-actions">
            <button class="primary" type="button" (click)="onRecordPayment()" [disabled]="saving()">
              Registrar abono
            </button>
          </div>
        </section>

        <section class="section">
          <h2>Voucher</h2>
          @if (voucherToken(); as token) {
            <p>
              Enlace:
              <a [href]="publicLink(token)" target="_blank" rel="noopener">{{
                publicLink(token)
              }}</a>
            </p>
          } @else {
            <app-alert kind="info">
              El voucher se mostró al confirmar. Un administrador puede reemitirlo.
            </app-alert>
            @if (isAdmin()) {
              <button type="button" (click)="onRotate()" [disabled]="saving()">
                Reemitir voucher
              </button>
            }
          }
          <div class="actions">
            <button type="button" (click)="onCopyWhatsapp()" [disabled]="saving()">
              Copiar para WhatsApp
            </button>
            <button type="button" (click)="onPrint()">Imprimir</button>
          </div>
        </section>

        @if (!isTerminal() || isAdmin()) {
          <section class="section danger-zone" aria-labelledby="danger-zone-title">
            <h2 id="danger-zone-title">Zona de peligro</h2>
            @if (!isTerminal()) {
              <div class="danger-row">
                <div>
                  <p class="danger-title">Cancelar reserva</p>
                  <p class="hint">La reserva pasa a «Cancelada». No se puede deshacer.</p>
                </div>
                <button
                  class="danger"
                  type="button"
                  (click)="cancelDialogOpen.set(true)"
                  [disabled]="saving()"
                >
                  Cancelar reserva…
                </button>
              </div>
            }
            @if (isAdmin()) {
              <div class="danger-row">
                <div>
                  <p class="danger-title">Anular voucher</p>
                  <p class="hint">El enlace público actual deja de funcionar.</p>
                </div>
                <button
                  class="danger"
                  type="button"
                  (click)="voidDialogOpen.set(true)"
                  [disabled]="saving()"
                >
                  Anular voucher…
                </button>
              </div>
            }
          </section>
        }

        <app-confirm-dialog
          [open]="cancelDialogOpen()"
          [title]="'¿Cancelar la reserva ' + current.reference + '?'"
          confirmLabel="Cancelar reserva"
          cancelLabel="Volver sin cancelar"
          [busy]="saving()"
          [confirmDisabled]="!canSubmitCancel()"
          (confirmed)="onCancel()"
          (dismissed)="cancelDialogOpen.set(false)"
        >
          <dl class="facts">
            <div>
              <dt>Estado actual</dt>
              <dd>{{ statusLabel(current.status) }}</dd>
            </div>
            <div>
              <dt>Pagado</dt>
              <dd>{{ current.paid_total }} {{ current.currency }}</dd>
            </div>
          </dl>
          @if (error(); as failure) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          }
          <app-alert kind="warning">
            La reserva pasará a «Cancelada» y no se podrá reactivar.
          </app-alert>
          <div class="field">
            <label class="req" for="cancel-reason">Motivo</label>
            <textarea
              id="cancel-reason"
              maxlength="500"
              aria-describedby="cancel-reason-hint"
              [value]="cancelReason()"
              (input)="cancelReason.set($any($event.target).value)"
            ></textarea>
            <p class="hint" id="cancel-reason-hint">
              Obligatorio, hasta 500 caracteres ({{ cancelReason().trim().length }}/500).
            </p>
          </div>
          @if (current.status === 'in_progress') {
            <div class="field">
              <label class="req" for="cancel-contingency">Informe de contingencia</label>
              <textarea
                id="cancel-contingency"
                [value]="contingency()"
                (input)="contingency.set($any($event.target).value)"
              ></textarea>
              <p class="hint">Obligatorio para cancelar una reserva en ejecución.</p>
            </div>
          }
        </app-confirm-dialog>

        <app-confirm-dialog
          [open]="voidDialogOpen()"
          title="¿Anular el voucher?"
          confirmLabel="Anular voucher"
          [busy]="saving()"
          (confirmed)="onVoid()"
          (dismissed)="voidDialogOpen.set(false)"
        >
          @if (error(); as failure) {
            <app-alert kind="error">{{ failure.message }}</app-alert>
          }
          <p>
            El enlace público del voucher de {{ current.reference }} dejará de funcionar para el
            viajero. Para enviar uno nuevo habrá que reemitirlo.
          </p>
        </app-confirm-dialog>
      } @else {
        <app-alert kind="warning">No se encontró la reserva.</app-alert>
      }
    </div>
  `,
  styles: `
    .stack {
      display: grid;
      gap: 1rem;
      max-width: 48rem;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .plain-list {
      margin: 0;
      padding-left: 1.1rem;
    }

    .service {
      display: grid;
      gap: 0.6rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--color-border);
    }

    .service:first-of-type {
      padding-top: 0;
      border-top: 0;
    }

    .service h3 {
      margin: 0;
      font-size: 0.95rem;
    }

    .service .meta {
      color: var(--color-text-muted);
      font-size: 0.875rem;
    }

    .field.align-end {
      align-content: end;
    }

    .danger-zone {
      border-color: var(--color-danger-border);
    }

    .danger-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--color-border);
    }

    .danger-zone > h2 + .danger-row {
      padding-top: 0;
      border-top: 0;
    }

    .danger-title {
      font-weight: 600;
    }
  `,
})
export class ReservationDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly reservations = inject(ReservationService);
  private readonly auth = inject(AuthService);

  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  protected readonly detail = signal<ReservationDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<AppError | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly providers = signal<{ id: string; name: string }[]>([]);
  protected readonly cancelReason = signal('');
  protected readonly contingency = signal('');
  protected readonly cancelDialogOpen = signal(false);
  protected readonly voidDialogOpen = signal(false);
  protected readonly reassignTarget = signal('');
  protected readonly reassignReason = signal('');
  protected readonly versionItems = signal<ReservationItem[]>([]);
  protected readonly payAmount = signal('');
  protected readonly payOn = signal(todayLocal());
  protected readonly payMethod = signal<PaymentMethod>('bank_transfer');
  protected readonly payRef = signal('');
  protected readonly receiptFile = signal<File | null>(null);
  protected readonly voucherToken = signal<string | null>(null);
  protected readonly methods: PaymentMethod[] = ['bank_transfer', 'cash', 'card_manual', 'other'];
  protected readonly statusLabel = (s: ReservationStatus) => RESERVATION_STATUS_LABELS[s];
  protected readonly opsLabel = (s: ReservationItem['ops_status']) =>
    RESERVATION_OPS_STATUS_LABELS[s];
  protected readonly methodLabel = (m: PaymentMethod) => PAYMENT_METHOD_LABELS[m];
  protected readonly documentLabel = (d: keyof typeof ID_DOCUMENT_TYPE_LABELS) =>
    ID_DOCUMENT_TYPE_LABELS[d];
  protected readonly canOperate = computed(() =>
    hasRoleAtLeast(this.auth.profile()?.role ?? null, 'operator'),
  );
  protected readonly isAdmin = computed(() => this.auth.profile()?.role === 'admin');
  /** Mirrors `cancel_reservation`: reason 1–500; in execution it also needs the report. */
  protected readonly canSubmitCancel = computed(() => {
    const reason = this.cancelReason().trim();
    if (reason.length === 0 || reason.length > 500) {
      return false;
    }
    return this.detail()?.status !== 'in_progress' || this.contingency().trim().length > 0;
  });
  protected readonly isTerminal = computed(() => {
    const status = this.detail()?.status;
    return status != null && isReservationTerminal(status);
  });

  constructor() {
    effect(() => {
      const id = this.params().get('id');
      untracked(() => {
        void this.load(id);
      });
    });
  }

  protected publicLink(token: string): string {
    return publicVoucherUrl(window.location.origin, token);
  }

  protected patchItemDate(index: number, field: 'start_date' | 'end_date', value: string): void {
    this.versionItems.update((rows) =>
      rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  }

  protected onReceipt(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.receiptFile.set(input.files?.[0] ?? null);
  }

  protected async onTransition(to: ReservationStatus): Promise<void> {
    await this.run(async () => {
      const id = this.detail()?.id;
      if (!id) {
        return;
      }
      await this.reservations.transition(id, to);
      this.notice.set('Estado actualizado.');
      await this.reload();
    });
  }

  protected async onCancel(): Promise<void> {
    await this.run(async () => {
      const current = this.detail();
      if (!current) {
        return;
      }
      await this.reservations.cancel(
        current.id,
        this.cancelReason().trim(),
        current.status === 'in_progress' ? this.contingency().trim() : null,
      );
      this.cancelDialogOpen.set(false);
      this.cancelReason.set('');
      this.contingency.set('');
      this.notice.set('Reserva cancelada.');
      await this.reload();
    });
  }

  protected async onCopyOrder(item: ReservationItem): Promise<void> {
    await this.run(async () => {
      const payload = await this.reservations.providerOrderText(item.id);
      await navigator.clipboard.writeText(formatProviderOrder(payload, this.detail()?.reference));
      this.notice.set(`Orden de «${item.item_label}» copiada como texto.`);
    });
  }

  protected async onMarkSent(itemId: string): Promise<void> {
    await this.run(async () => {
      await this.reservations.markOrderSent(itemId, 'print');
      this.notice.set('Orden marcada como enviada.');
      await this.reload();
    });
  }

  protected async onReassign(itemId: string): Promise<void> {
    await this.run(async () => {
      const providerId = this.reassignTarget();
      if (!providerId) {
        return;
      }
      await this.reservations.reassignProvider(itemId, providerId, this.reassignReason().trim());
      this.notice.set('Proveedor reasignado.');
      await this.reload();
    });
  }

  protected async onNewVersion(): Promise<void> {
    await this.run(async () => {
      const current = this.detail();
      if (!current) {
        return;
      }
      const passengers: ReservationPassengerInput[] = current.passengers.map((pax) => ({
        first_name: pax.first_name,
        last_name: pax.last_name,
        document_type: pax.document_type,
        document_number: pax.document_number,
        date_of_birth: pax.date_of_birth,
        special_requirements: pax.special_requirements,
      }));
      const created = await this.reservations.createVersion(
        current.id,
        this.versionItems(),
        passengers,
      );
      this.notice.set('Versión nueva creada.');
      await this.router.navigate(['/sales/reservations', created.version_id]);
    });
  }

  protected async onRecordPayment(): Promise<void> {
    await this.run(async () => {
      const current = this.detail();
      const orgId = this.auth.profile()?.organization_id;
      if (!current || !orgId) {
        return;
      }
      let receiptPath: string | null = null;
      const file = this.receiptFile();
      if (file) {
        receiptPath = await this.reservations.uploadReceipt(orgId, current.family_id, file);
      }
      await this.reservations.recordPayment(current.family_id, {
        amount: Number(this.payAmount()),
        currency: current.currency,
        paid_on: this.payOn(),
        method: this.payMethod(),
        transfer_reference: this.payRef().trim(),
        receipt_path: receiptPath,
      });
      this.notice.set('Abono registrado.');
      this.payAmount.set('');
      this.payRef.set('');
      this.receiptFile.set(null);
      await this.reload();
    });
  }

  protected async onCopyWhatsapp(): Promise<void> {
    await this.run(async () => {
      const id = this.detail()?.id;
      if (!id) {
        return;
      }
      const text = await this.reservations.whatsappText(id);
      await navigator.clipboard.writeText(text);
      this.notice.set('Texto copiado para WhatsApp.');
    });
  }

  protected onPrint(): void {
    window.print();
  }

  protected async onVoid(): Promise<void> {
    await this.run(async () => {
      const familyId = this.detail()?.family_id;
      if (!familyId) {
        return;
      }
      await this.reservations.voidVoucher(familyId);
      this.voidDialogOpen.set(false);
      this.voucherToken.set(null);
      this.notice.set('Voucher anulado.');
    });
  }

  protected async onRotate(): Promise<void> {
    await this.run(async () => {
      const familyId = this.detail()?.family_id;
      if (!familyId) {
        return;
      }
      const token = await this.reservations.rotateVoucher(familyId);
      this.voucherToken.set(token);
      this.notice.set('Voucher reemitido. Cópielo ahora.');
    });
  }

  private async load(id: string | null): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    if (!id) {
      this.detail.set(null);
      this.loading.set(false);
      return;
    }
    try {
      const [detail, providers] = await Promise.all([
        this.reservations.getById(id),
        this.reservations.listProviders(),
      ]);
      this.detail.set(detail);
      this.providers.set(providers);
      this.versionItems.set(detail?.items ?? []);
      this.voucherToken.set(detail ? this.reservations.readStoredToken(detail.family_id) : null);
    } catch (failure) {
      this.error.set(toAppError(failure));
      this.detail.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  private async reload(): Promise<void> {
    await this.load(this.params().get('id'));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.saving.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.saving.set(false);
    }
  }
}
