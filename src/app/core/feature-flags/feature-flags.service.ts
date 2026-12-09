import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { fromEvent, merge, switchMap, timer } from 'rxjs';
import { SupabaseService } from '../auth/services/supabase.service';

export const AGENCY_REGISTRATION = 'agency_registration';

@Injectable({ providedIn: 'root' })
export class FeatureFlagsService {
  private readonly db = inject(SupabaseService).client;

  async enabled(key: string): Promise<boolean> {
    try {
      const { data, error } = await this.db
        .rpc('feature_enabled', { p_key: key })
        .abortSignal(AbortSignal.timeout(5000));
      return !error && data === true;
    } catch {
      return false;
    }
  }

  /** Lives only as long as the consuming screen. Null means the first check is pending. */
  watch(key: string) {
    return toSignal(
      merge(timer(0, 30_000), fromEvent(window, 'focus'), fromEvent(window, 'offline')).pipe(
        switchMap(() => this.enabled(key)),
      ),
      { initialValue: null },
    );
  }
}
