import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, PRIMARY_OUTLET, Router, type Params } from '@angular/router';
import { filter } from 'rxjs';

/** Paths remembered per visit; enough for every list in the panel. */
const MAX_REMEMBERED = 40;

/**
 * Remembers the query string (filters, search, page) each path was last shown with, so a
 * «Volver a …» link can return to the list exactly as the person left it. Memory only:
 * a reload or a direct URL simply falls back to the unfiltered list.
 */
@Injectable({ providedIn: 'root' })
export class ListReturnMemory {
  private readonly router = inject(Router);
  private readonly lastQuery = new Map<string, Params>();

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((event) => this.remember(event.urlAfterRedirects));
    this.remember(this.router.url);
  }

  /** Query params the path was last visited with, or null when it was never visited. */
  queryFor(path: string): Params | null {
    return this.lastQuery.get(normalizePath(path)) ?? null;
  }

  private remember(url: string): void {
    const tree = this.router.parseUrl(url);
    const segments = tree.root.children[PRIMARY_OUTLET]?.segments ?? [];
    const path = normalizePath(`/${segments.map((segment) => segment.path).join('/')}`);
    this.lastQuery.delete(path);
    this.lastQuery.set(path, { ...tree.queryParams });
    if (this.lastQuery.size > MAX_REMEMBERED) {
      const oldest = this.lastQuery.keys().next().value;
      if (oldest !== undefined) {
        this.lastQuery.delete(oldest);
      }
    }
  }
}

function normalizePath(path: string): string {
  const trimmed = path.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}
