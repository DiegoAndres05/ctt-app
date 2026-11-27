import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { customerDisplayName } from '../../../../core/customers/models/customer.model';
import { toAppError } from '../../../../core/error/error-handler';
import {
  RESERVATION_STATUS_LABELS,
  type ReservationListRow,
  type ReservationStatus,
} from '../../../../core/reservations/models/reservation.model';
import { ReservationService } from '../../../../core/reservations/services/reservation.service';
import { DataTableComponent } from '../../../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { formatDateRange } from '../../../../shared/format/dates';
import { MoneyPipe } from '../../../../shared/format/money';
import {
  LIST_SEARCH_DEBOUNCE_MS,
  debounce,
  emptyListQuery,
  hasActiveListFilters,
  listQueryToParams,
  pageCount,
  parseListQuery,
  withListFilterChange,
  type ListQuery,
} from '../../../../shared/components/data-table/list-query';

const STATUSES: ReservationStatus[] = [
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
];

@Component({
  selector: 'app-reservation-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, RouterLink, DataTableComponent, StatusBadgeComponent],
  template: `
    <app-data-table
      title="Reservas"
      [loading]="loading()"
      [error]="error()"
      [total]="total()"
      [page]="query().page"
      [filtered]="filteredActive()"
      emptyMessage="Todavía no hay reservas."
      loadingLabel="Cargando reservas…"
      (pageChange)="onPage($event)"
      (clearFilters)="onClear()"
    >
      <div dataTableFilters class="filters-bar">
        <label for="reservation-q">
          Buscar
          <input
            id="reservation-q"
            type="search"
            [value]="searchDraft()"
            (input)="onSearch($event)"
            placeholder="Localizador, cotización o cliente"
          />
        </label>
        <label for="reservation-status">
          Estado
          <select id="reservation-status" [value]="query().status" (change)="onStatus($event)">
            <option value="">Todos</option>
            @for (status of statuses; track status) {
              <option [value]="status">{{ statusLabel(status) }}</option>
            }
          </select>
        </label>
      </div>

      <table class="data responsive">
        <caption class="visually-hidden">
          Reservas
        </caption>
        <thead>
          <tr>
            <th scope="col">Localizador</th>
            <th scope="col">Cliente</th>
            <th scope="col">Estado</th>
            <th scope="col">Viaje</th>
            <th scope="col" class="num">Total</th>
            <th scope="col" class="num">Saldo</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.version_id) {
            <tr>
              <td class="cell-ref ref">
                <a [routerLink]="['/sales/reservations', row.version_id]">{{ row.reference }}</a>
              </td>
              <td data-label="Cliente">{{ displayName(row) }}</td>
              <td class="cell-status">
                <app-status-badge domain="reservation" [status]="row.status" />
              </td>
              <td data-label="Viaje">{{ travelDates(row) }}</td>
              <td class="num" data-label="Total">{{ row.total | money: row.currency }}</td>
              <td class="num" data-label="Saldo">{{ row.balance | money: row.currency }}</td>
            </tr>
          }
        </tbody>
      </table>
    </app-data-table>
  `,
})
export class ReservationListComponent {
  private readonly reservations = inject(ReservationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly query = computed(() => parseListQuery(this.params()));
  protected readonly statuses = STATUSES;
  protected readonly statusLabel = (status: ReservationStatus) => RESERVATION_STATUS_LABELS[status];
  protected readonly searchDraft = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<ReservationListRow[]>([]);
  protected readonly total = signal(0);
  protected readonly filteredActive = computed(() => hasActiveListFilters(this.query()));
  private appliedQ = '';

  private readonly commitSearch = debounce((value: string) => {
    this.write(withListFilterChange(this.query(), { q: value.trim() }));
  }, LIST_SEARCH_DEBOUNCE_MS);

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.commitSearch.cancel();
    });

    effect(() => {
      const q = this.query().q;
      untracked(() => {
        if (q !== this.appliedQ) {
          this.appliedQ = q;
          this.searchDraft.set(q);
        }
      });
    });

    effect(() => {
      const query = this.query();
      untracked(() => {
        void this.load(query);
      });
    });
  }

  protected displayName(row: ReservationListRow): string {
    return customerDisplayName({
      first_name: row.customer_first_name,
      last_name: row.customer_last_name,
      is_anonymized: row.customer_is_anonymized,
    });
  }

  protected travelDates(row: ReservationListRow): string {
    return formatDateRange(row.travel_start_date, row.travel_end_date);
  }

  protected onSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchDraft.set(value);
    this.commitSearch(value);
  }

  protected onStatus(event: Event): void {
    this.write(
      withListFilterChange(this.query(), { status: (event.target as HTMLSelectElement).value }),
    );
  }

  protected onPage(page: number): void {
    this.write({ ...this.query(), page });
  }

  protected onClear(): void {
    this.searchDraft.set('');
    this.write(emptyListQuery());
  }

  private write(next: ListQuery): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: listQueryToParams(next),
    });
  }

  private async load(query: ListQuery): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const page = await this.reservations.listPage({
        q: query.q,
        status: query.status as ReservationStatus | '',
        page: query.page,
      });
      this.rows.set(page.rows);
      this.total.set(page.total);
      const pages = pageCount(page.total);
      if (page.total > 0 && query.page > pages) {
        this.write({ ...query, page: pages });
      }
    } catch (failure) {
      this.error.set(toAppError(failure).message);
      this.rows.set([]);
      this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }
}
