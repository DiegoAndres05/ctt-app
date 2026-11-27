import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toAppError, type AppError } from '../../../core/error/error-handler';
import type { ProductRankRow, SalesSummary } from '../../../core/analytics/models/analytics.model';
import { AnalyticsService } from '../../../core/analytics/services/analytics.service';
import { AlertComponent } from '../../../shared/components/alert/alert.component';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';
import { monthStart, today } from '../funnel/funnel-report.component';
import { MoneyPipe } from '../../../shared/format/money';

@Component({
  selector: 'app-sales-report',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AlertComponent, SpinnerComponent, MoneyPipe],
  template: `
    <div class="stack">
      <h1>Productos e ingresos</h1>
      <form class="filters-bar" (submit)="onLoad($event)">
        <label>
          Desde
          <input type="date" [value]="from()" (input)="from.set($any($event.target).value)"
        /></label>
        <label>
          Hasta
          <input type="date" [value]="to()" (input)="to.set($any($event.target).value)"
        /></label>
        <button class="primary" type="submit" [disabled]="loading()">Consultar</button>
        <button type="button" (click)="onCsv()" [disabled]="rows().length === 0">
          Descargar CSV
        </button>
      </form>
      @if (loading()) {
        <app-spinner label="Cargando ranking…" />
      } @else if (error(); as failure) {
        <app-alert kind="error">{{ failure.message }}</app-alert>
      } @else {
        @if (summaries().length === 0 && rows().length === 0) {
          <p>No hay movimientos en este período.</p>
        }
        @if (summaries().length > 0) {
          <div class="table-wrap">
            <table class="data">
              <caption class="visually-hidden">
                Resumen de ventas por moneda
              </caption>
              <thead>
                <tr>
                  <th scope="col">Moneda</th>
                  <th scope="col" class="num">Brutos</th>
                  <th scope="col" class="num">Cancelados</th>
                  <th scope="col" class="num">Netos</th>
                  <th scope="col" class="num">Recaudado</th>
                  <th scope="col" class="num">Saldo</th>
                </tr>
              </thead>
              <tbody>
                @for (s of summaries(); track s.currency) {
                  <tr>
                    <th scope="row">{{ s.currency }}</th>
                    <td class="num">{{ s.gross | money: s.currency }}</td>
                    <td class="num">{{ s.cancelled | money: s.currency }}</td>
                    <td class="num">{{ s.net | money: s.currency }}</td>
                    <td class="num">{{ s.paid_total | money: s.currency }}</td>
                    <td class="num">{{ s.balance | money: s.currency }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
        @if (rows().length > 0) {
          <div class="table-wrap">
            <table class="data">
              <thead>
                <tr>
                  <th>Servicio</th>
                  <th class="num">Reservas</th>
                  <th class="num">Viajeros</th>
                  <th class="num">Ingresos</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track $index) {
                  <tr>
                    <td>{{ row.item_label }}</td>
                    <td class="num">{{ row.reservation_count }}</td>
                    <td class="num">{{ row.traveler_count }}</td>
                    <td class="num">{{ row.revenue | money: row.currency }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .stack {
      display: grid;
      gap: 1rem;
      max-width: 48rem;
    }
  `,
})
export class SalesReportComponent {
  private readonly analytics = inject(AnalyticsService);
  protected readonly from = signal(monthStart());
  protected readonly to = signal(today());
  protected readonly loading = signal(false);
  protected readonly error = signal<AppError | null>(null);
  protected readonly summaries = signal<SalesSummary[]>([]);
  protected readonly rows = signal<ProductRankRow[]>([]);

  constructor() {
    void this.load();
  }

  protected onLoad(event: Event): void {
    event.preventDefault();
    void this.load();
  }

  protected onCsv(): void {
    this.analytics.downloadCsv(
      `productos-${this.from()}.csv`,
      this.rows() as unknown as Record<string, unknown>[],
    );
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [summaries, rows] = await Promise.all([
        this.analytics.salesSummary(this.from(), this.to()),
        this.analytics.productRanking(this.from(), this.to()),
      ]);
      this.summaries.set(summaries);
      this.rows.set(rows);
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.loading.set(false);
    }
  }
}
