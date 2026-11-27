import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../auth/services/supabase.service';
import { customerDisplayName } from '../customers/models/customer.model';
import { toAppError } from '../error/error-handler';
import {
  rankSearchResults,
  type SearchKind,
  type SearchPlan,
  type SearchResult,
} from './global-search';

/** Rows read per kind; the ranked list shows at most `RESULT_LIMIT`. */
const PER_KIND_LIMIT = 5;
export const RESULT_LIMIT = 10;

const CUSTOMER_COLUMNS = 'customer_first_name, customer_last_name, customer_is_anonymized';

interface ReferenceSource {
  view: string;
  idColumn: string;
  /** Version lists return one row per version: the newest comes first and wins. */
  versioned: boolean;
}

/** List views the screens already read under RLS (security_invoker). Reads only. */
const SOURCES: Readonly<Record<Exclude<SearchKind, 'customer'>, ReferenceSource>> = {
  request: { view: 'customer_request_list', idColumn: 'id', versioned: false },
  'pre-reservation': { view: 'pre_reservation_list', idColumn: 'id', versioned: false },
  quotation: { view: 'quotation_list', idColumn: 'version_id', versioned: true },
  reservation: { view: 'reservation_list', idColumn: 'version_id', versioned: true },
};

interface ReferenceRow {
  [column: string]: unknown;
  reference: string;
  status: string;
  customer_first_name: string;
  customer_last_name: string | null;
  customer_is_anonymized: boolean;
}

interface CustomerRow {
  id: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  is_anonymized: boolean;
}

/**
 * Global search of the top bar (B-33). It never calls an RPC (the list screens' expiry
 * sweeps are writes): only `select … limit` over the list views and `customer_list`.
 */
@Injectable({ providedIn: 'root' })
export class GlobalSearchService {
  private readonly supabase = inject(SupabaseService);

  async search(plan: SearchPlan): Promise<SearchResult[]> {
    if (plan.type === 'empty') {
      return [];
    }
    if (plan.type === 'name') {
      return rankSearchResults(await this.customers(plan.term), null, RESULT_LIMIT);
    }
    const groups = await Promise.all(
      plan.kinds.map((kind) =>
        kind === 'customer' ? Promise.resolve([]) : this.references(kind, plan.pattern),
      ),
    );
    return rankSearchResults(groups.flat(), plan.exact, RESULT_LIMIT);
  }

  private async references(
    kind: Exclude<SearchKind, 'customer'>,
    pattern: string,
  ): Promise<SearchResult[]> {
    const source = SOURCES[kind];
    let query = this.supabase.client
      .from(source.view)
      .select(`${source.idColumn}, reference, status, ${CUSTOMER_COLUMNS}`)
      .ilike('reference', pattern)
      .order('reference', { ascending: true });
    if (source.versioned) {
      query = query.order('version_number', { ascending: false });
    }
    const { data, error } = await query.limit(
      source.versioned ? PER_KIND_LIMIT * 2 : PER_KIND_LIMIT,
    );
    if (error) {
      throw toAppError(error);
    }
    return ((data ?? []) as unknown as ReferenceRow[]).map((row) => ({
      kind,
      id: String(row[source.idColumn]),
      title: row.reference,
      subtitle: customerDisplayName({
        first_name: row.customer_first_name,
        last_name: row.customer_last_name,
        is_anonymized: row.customer_is_anonymized,
      }),
      status: row.status,
    }));
  }

  private async customers(term: string): Promise<SearchResult[]> {
    const pattern = `*${term}*`;
    const filters = [
      `first_name.ilike.${pattern}`,
      `last_name.ilike.${pattern}`,
      `email.ilike.${pattern}`,
    ];
    // «Ana Pérez»: first word on the first name, the rest on the last name.
    const [first, ...rest] = term.split(' ');
    if (rest.length > 0) {
      filters.push(`and(first_name.ilike.*${first}*,last_name.ilike.*${rest.join(' ')}*)`);
    }
    const { data, error } = await this.supabase.client
      .from('customer_list')
      .select('id, first_name, last_name, email, is_anonymized')
      .eq('is_anonymized', false)
      .or(filters.join(','))
      .order('last_request_at', { ascending: false, nullsFirst: false })
      .limit(PER_KIND_LIMIT * 2);
    if (error) {
      throw toAppError(error);
    }
    return ((data ?? []) as CustomerRow[]).map((row) => ({
      kind: 'customer' as const,
      id: row.id,
      title: customerDisplayName(row),
      subtitle: row.email ?? '',
      status: null,
    }));
  }
}
