import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { toAppError, type AppError } from '../../core/error/error-handler';
import type { PublicVoucher } from '../../core/reservations/models/reservation.model';
import { ReservationService } from '../../core/reservations/services/reservation.service';
import { AlertComponent } from '../../shared/components/alert/alert.component';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';
import { formatDateRange } from '../../shared/format/dates';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'app-public-voucher',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AlertComponent, SpinnerComponent, StatusBadgeComponent],
  template: `
    <main class="public-page">
      <article class="voucher">
        @if (loading()) {
          <app-spinner label="Cargando voucher…" />
        } @else if (error(); as failure) {
          <app-alert kind="error">{{ failure.message }}</app-alert>
        } @else if (voucher(); as data) {
          @if (data.available) {
            <header>
              <div class="title-status">
                <h1>Voucher {{ data.reference }}</h1>
                <app-status-badge domain="reservation" [status]="data.status" />
              </div>
              <p>Viaje: {{ range(data.travel_start_date, data.travel_end_date) }}</p>
            </header>
            <section>
              <h2>Pasajeros</h2>
              <ul>
                @for (pax of data.passengers; track $index) {
                  <li>{{ pax.first_name }} {{ pax.last_name }}</li>
                }
              </ul>
            </section>
            <section>
              <h2>Itinerario</h2>
              <ul>
                @for (item of data.items; track $index) {
                  <li>
                    {{ item.title }} · {{ range(item.start_date, item.end_date) }} · Cantidad:
                    {{ item.quantity }}
                  </li>
                }
              </ul>
            </section>
            <section>
              <h2>Asistencia</h2>
              <p>{{ data.assistance_phones || '—' }}</p>
            </section>
            <section>
              <h2>Políticas</h2>
              <p>{{ data.terms }}</p>
            </section>
            <button type="button" (click)="print()">Imprimir</button>
          } @else {
            <h1>Voucher</h1>
            <app-alert kind="warning">Este voucher ya no está disponible.</app-alert>
          }
        }
      </article>
    </main>
  `,
  styles: `
    .public-page {
      display: grid;
      place-items: start center;
      min-height: 100vh;
      padding: 1rem;
    }
    .voucher {
      display: grid;
      gap: 0.85rem;
      width: min(40rem, 100%);
    }
    @media (max-width: 360px) {
      .public-page {
        padding: 0.5rem;
      }
    }
    @media print {
      .public-page {
        display: block;
        min-height: 0;
        padding: 0;
      }
      .voucher {
        width: auto;
      }
    }
  `,
})
export class PublicVoucherComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly reservations = inject(ReservationService);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  protected readonly loading = signal(true);
  protected readonly error = signal<AppError | null>(null);
  protected readonly voucher = signal<PublicVoucher | null>(null);
  protected readonly range = (start: string, end: string | null) => formatDateRange(start, end);

  constructor() {
    effect(() => {
      const token = this.params().get('token');
      untracked(() => {
        void this.load(token);
      });
    });
  }

  protected print(): void {
    window.print();
  }

  private async load(token: string | null): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.voucher.set(await this.reservations.getPublicVoucher(token ?? ''));
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.loading.set(false);
    }
  }
}
