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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { hasRoleAtLeast } from '../../../../core/auth/models/user.model';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { todayLocal } from '../../../../core/dates/today-local';
import { toAppError, type AppError } from '../../../../core/error/error-handler';
import {
  ID_DOCUMENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  isReservationTerminal,
  publicVoucherUrl,
  type PaymentMethod,
  type ReservationDetail,
  type ReservationItem,
  type ReservationPassengerInput,
  type ReservationPayment,
  type ReservationStatus,
} from '../../../../core/reservations/models/reservation.model';
import { formatProviderOrder } from '../../../../core/reservations/provider-order-text';
import { ReservationService } from '../../../../core/reservations/services/reservation.service';
import { ActionMenuComponent } from '../../../../shared/components/action-menu/action-menu.component';
import { AlertComponent } from '../../../../shared/components/alert/alert.component';
import { BackLinkComponent } from '../../../../shared/components/back-link/back-link.component';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { DrawerComponent } from '../../../../shared/components/drawer/drawer.component';
import { PageHeaderComponent } from '../../../../shared/components/page-header/page-header.component';
import { SpinnerComponent } from '../../../../shared/components/spinner/spinner.component';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { DERIVED_BADGES } from '../../../../shared/components/status-badge/status-badge.model';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { AppDatePipe, formatDateRange } from '../../../../shared/format/dates';
import { MoneyPipe } from '../../../../shared/format/money';
import { buildCaseTrail, type CaseNode } from '../../shared/case-trail';
import { CaseTrailService, type CaseCustomer } from '../../shared/case-trail.service';
import { CaseTimelineComponent } from '../../shared/case-timeline.component';
import { reservationPrimaryAction } from '../../shared/primary-action';

type DrawerKind = 'payment' | 'version' | 'reassign';

/**
 * Reservation detail (audit §7.6): header with the one primary action of the state, the case
 * timeline, services and travellers on the left, payments on the right, and every destructive
 * or rarely used action in «Zona de peligro». Secondary forms (payment, new version, provider
 * reassignment) open in a side panel. Amounts are painted from the server and never summed.
 */
@Component({
  selector: 'app-reservation-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActionMenuComponent,
    AlertComponent,
    AppDatePipe,
    BackLinkComponent,
    CaseTimelineComponent,
    ConfirmDialogComponent,
    DrawerComponent,
    MoneyPipe,
    PageHeaderComponent,
    RouterLink,
    SpinnerComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './reservation-detail.component.html',
  styleUrl: './reservation-detail.component.scss',
})
export class ReservationDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly reservations = inject(ReservationService);
  private readonly auth = inject(AuthService);
  private readonly cases = inject(CaseTrailService);
  private readonly toast = inject(ToastService);

  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  protected readonly detail = signal<ReservationDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<AppError | null>(null);
  protected readonly providers = signal<{ id: string; name: string }[]>([]);
  protected readonly cancelReason = signal('');
  protected readonly contingency = signal('');
  protected readonly cancelDialogOpen = signal(false);
  protected readonly voidDialogOpen = signal(false);
  protected readonly drawer = signal<DrawerKind | null>(null);
  protected readonly reassignItem = signal<ReservationItem | null>(null);
  protected readonly reassignTarget = signal('');
  protected readonly reassignReason = signal('');
  protected readonly versionItems = signal<ReservationItem[]>([]);
  protected readonly payAmount = signal('');
  protected readonly payOn = signal(todayLocal());
  protected readonly payMethod = signal<PaymentMethod>('bank_transfer');
  protected readonly payRef = signal('');
  protected readonly receiptFile = signal<File | null>(null);
  protected readonly voucherToken = signal<string | null>(null);
  protected readonly trail = signal<CaseNode[]>([]);
  protected readonly customer = signal<CaseCustomer | null>(null);
  protected readonly openingReceipt = signal<string | null>(null);
  protected readonly methods: PaymentMethod[] = ['bank_transfer', 'cash', 'card_manual', 'other'];
  protected readonly derived = DERIVED_BADGES;
  protected readonly methodLabel = (m: PaymentMethod) => PAYMENT_METHOD_LABELS[m];
  protected readonly documentLabel = (d: keyof typeof ID_DOCUMENT_TYPE_LABELS) =>
    ID_DOCUMENT_TYPE_LABELS[d];

  protected readonly canOperate = computed(() =>
    hasRoleAtLeast(this.auth.profile()?.role ?? null, 'operator'),
  );
  protected readonly isAdmin = computed(() => this.auth.profile()?.role === 'admin');
  /** Header primary (audit §8.7): who moves the trip forward, or who registers the money. */
  protected readonly primary = computed(() => {
    const current = this.detail();
    return current
      ? reservationPrimaryAction({
          status: current.status,
          role: this.auth.profile()?.role ?? null,
        })
      : null;
  });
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
  /** Newest payment first: the one just registered is the one the person looks for. */
  protected readonly payments = computed<ReservationPayment[]>(() =>
    [...(this.detail()?.payments ?? [])].sort(
      (a, b) => b.paid_on.localeCompare(a.paid_on) || b.created_at.localeCompare(a.created_at),
    ),
  );
  protected readonly travellers = computed(() => {
    const current = this.detail();
    if (!current) {
      return '';
    }
    const adults = `${current.party_adults} ${current.party_adults === 1 ? 'adulto' : 'adultos'}`;
    const children =
      current.party_children > 0
        ? ` · ${current.party_children} ${current.party_children === 1 ? 'niño' : 'niños'}`
        : '';
    return adults + children;
  });

  private caseRequest = 0;

  constructor() {
    effect(() => {
      const id = this.params().get('id');
      untracked(() => {
        void this.load(id);
      });
    });
  }

  /** Derived from the server's `balance`; the UI never sums payments. */
  protected hasBalanceDue(current: ReservationDetail): boolean {
    return (
      Number(current.balance) > 0 &&
      current.status !== 'cancelled' &&
      current.status !== 'superseded'
    );
  }

  protected travelDates(current: ReservationDetail): string {
    return formatDateRange(current.travel_start_date, current.travel_end_date);
  }

  protected itemDates(item: ReservationItem): string {
    return formatDateRange(item.start_date, item.end_date);
  }

  protected publicLink(token: string): string {
    return publicVoucherUrl(window.location.origin, token);
  }

  protected onPrimary(): void {
    switch (this.primary()?.id) {
      case 'reservation.start':
        void this.onTransition('in_progress');
        break;
      case 'reservation.complete':
        void this.onTransition('completed');
        break;
      case 'reservation.record-payment':
        this.openDrawer('payment');
        break;
    }
  }

  protected openDrawer(kind: DrawerKind, item: ReservationItem | null = null): void {
    this.error.set(null);
    if (kind === 'version') {
      this.versionItems.set(this.detail()?.items ?? []);
    }
    if (kind === 'reassign') {
      this.reassignItem.set(item);
      this.reassignTarget.set('');
      this.reassignReason.set('');
    }
    this.drawer.set(kind);
  }

  protected closeDrawer(): void {
    this.drawer.set(null);
  }

  protected openCancel(): void {
    this.error.set(null);
    this.cancelDialogOpen.set(true);
  }

  protected openVoid(): void {
    this.error.set(null);
    this.voidDialogOpen.set(true);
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
      this.toast.success(to === 'completed' ? 'Reserva completada.' : 'Reserva en ejecución.');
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
      this.toast.success(`Reserva ${current.reference} cancelada.`);
      await this.reload();
    });
  }

  protected async onCopyOrder(item: ReservationItem): Promise<void> {
    await this.run(async () => {
      const payload = await this.reservations.providerOrderText(item.id);
      await navigator.clipboard.writeText(formatProviderOrder(payload, this.detail()?.reference));
      this.toast.success(`Orden de «${item.item_label}» copiada como texto.`);
    });
  }

  protected async onMarkSent(item: ReservationItem): Promise<void> {
    await this.run(async () => {
      await this.reservations.markOrderSent(item.id, 'print');
      this.toast.success(`Orden de «${item.item_label}» marcada como enviada.`);
      await this.reload();
    });
  }

  protected async onReassign(): Promise<void> {
    const item = this.reassignItem();
    const providerId = this.reassignTarget();
    if (!item || !providerId) {
      return;
    }
    await this.run(async () => {
      await this.reservations.reassignProvider(item.id, providerId, this.reassignReason().trim());
      this.drawer.set(null);
      this.toast.success(`Proveedor de «${item.item_label}» reasignado.`);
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
      this.drawer.set(null);
      this.toast.success('Versión nueva creada.');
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
      this.drawer.set(null);
      this.toast.success('Abono registrado.');
      this.payAmount.set('');
      this.payRef.set('');
      this.receiptFile.set(null);
      await this.reload();
    });
  }

  /** Opens the stored receipt with a short-lived signed link (read only). */
  protected async onOpenReceipt(payment: ReservationPayment): Promise<void> {
    if (!payment.receipt_path) {
      return;
    }
    this.openingReceipt.set(payment.id);
    try {
      const url = await this.reservations.receiptUrl(payment.receipt_path);
      window.open(url, '_blank', 'noopener');
    } catch (failure) {
      this.toast.error(toAppError(failure).message);
    } finally {
      this.openingReceipt.set(null);
    }
  }

  protected async onCopyWhatsapp(): Promise<void> {
    await this.run(async () => {
      const id = this.detail()?.id;
      if (!id) {
        return;
      }
      const text = await this.reservations.whatsappText(id);
      await navigator.clipboard.writeText(text);
      this.toast.success('Texto copiado para WhatsApp.');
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
      this.toast.success('Voucher anulado. El enlace anterior dejó de funcionar.');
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
      this.toast.success(
        'Voucher reemitido. Copie el enlace ahora: solo se muestra en esta sesión.',
      );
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
      if (detail) {
        void this.loadCase(detail);
      }
    } catch (failure) {
      this.error.set(toAppError(failure));
      this.detail.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  /** Secondary read: the timeline and the customer link never block the page. */
  private async loadCase(detail: ReservationDetail): Promise<void> {
    const request = ++this.caseRequest;
    const loaded = await this.cases.fromReservation({
      version_id: detail.id,
      reference: detail.reference,
      status: detail.status,
      quotation_version_id: detail.quotation_version_id,
    });
    if (request !== this.caseRequest) {
      return;
    }
    this.trail.set(buildCaseTrail(loaded.parts, 'reservation'));
    this.customer.set(loaded.customer);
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
