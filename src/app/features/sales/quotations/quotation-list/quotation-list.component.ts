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
  QUOTATION_STATUS_LABELS,
  type QuotationListRow,
  type QuotationStatus,
} from '../../../../core/quotations/models/quotation.model';
import { QuotationService } from '../../../../core/quotations/services/quotation.service';
import { DataTableComponent } from '../../../../shared/components/data-table/data-table.component';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { AppDatePipe } from '../../../../shared/format/dates';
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

const STATUSES: QuotationStatus[] = [
  'draft',
  'issued',
  'accepted',
  'rejected',
  'expired',
  'voided',
  'superseded',
];

/**
 * Quotation inbox (US1). `listPage` runs `expire_due_quotations` before every read, so a
 * quotation whose validity ran out already shows as «Expirada».
 */
@Component({
  selector: 'app-quotation-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppDatePipe, MoneyPipe, RouterLink, DataTableComponent, StatusBadgeComponent],
  template: `
    <app-data-table
      title="Cotizaciones"
      [loading]="loading()"
      [error]="error()"
      [total]="total()"
      [page]="query().page"
      [filtered]="filteredActive()"
      emptyMessage="Todavía no hay cotizaciones."
      loadingLabel="Cargando cotizaciones…"
      (pageChange)="onPage($event)"
      (clearFilters)="onClear()"
    >
      <a dataTableCreate class="primary button-link" routerLink="/sales/quotations/new">
        Nueva cotización
      </a>

      <div dataTableFilters class="filters-bar">
        <label for="quotation-q">
          Buscar
          <input
            id="quotation-q"
            type="search"
            [value]="searchDraft()"
            (input)="onSearch($event)"
            placeholder="Referencia, pre-reserva o cliente"
          />
        </label>
        <label for="quotation-status">
          Estado
          <select id="quotation-status" [value]="query().status" (change)="onStatus($event)">
            <option value="">Todos</option>
            @for (status of statuses; track status) {
              <option [value]="status">{{ statusLabel(status) }}</option>
            }
          </select>
        </label>
      </div>

      <table class="data responsive">
        <caption class="visually-hidden">
          Cotizaciones
        </caption>
        <thead>
          <tr>
            <th scope="col">Referencia</th>
            <th scope="col">Cliente</th>
            <th scope="col">Estado</th>
            <th scope="col">Vigencia</th>
            <th scope="col" class="num">Total</th>
            <th scope="col">Versión</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.version_id) {
            <tr>
              <td class="cell-ref ref">
                <a [routerLink]="['/sales/quotations', row.version_id]">
                  {{ row.reference ?? 'Sin emitir' }}
                </a>
              </td>
              <td data-label="Cliente">{{ displayName(row) }}</td>
              <td class="cell-status">
                <app-status-badge domain="quotation" [status]="row.status" />
              </td>
              <td data-label="Vigencia">{{ row.valid_until | appDate: 'datetime' }}</td>
              <td class="num" data-label="Total">{{ row.total | money: row.currency }}</td>
              <td data-label="Versión">v{{ row.version_number }}</td>
            </tr>
          }
        </tbody>
      </table>
    </app-data-table>
  `,
})
export class QuotationListComponent {
  private readonly quotations = inject(QuotationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly query = computed(() => parseListQuery(this.params()));
  protected readonly statuses = STATUSES;
  protected readonly statusLabel = (status: QuotationStatus) => QUOTATION_STATUS_LABELS[status];
  protected readonly searchDraft = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<QuotationListRow[]>([]);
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

  protected displayName(row: QuotationListRow): string {
    return customerDisplayName({
      first_name: row.customer_first_name,
      last_name: row.customer_last_name,
      is_anonymized: row.customer_is_anonymized,
    });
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
      const page = await this.quotations.listPage({
        q: query.q,
        status: query.status as QuotationStatus | '',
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
