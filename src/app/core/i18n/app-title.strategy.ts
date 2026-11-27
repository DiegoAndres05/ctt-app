import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, type RouterStateSnapshot } from '@angular/router';

export const APP_NAME = 'CTTAdmin';

/**
 * Builds the browser-tab title from the deepest route `title` («Reservas · CTTAdmin»), so
 * every screen is identifiable in tabs, history and screen-reader announcements (WCAG 2.4.2).
 *
 * Routes with `data: { titleSuffix: false }` (the traveller's public pages) show their own
 * title without the internal product name.
 */
@Injectable({ providedIn: 'root' })
export class AppTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const routeTitle = this.buildTitle(snapshot);
    this.title.setTitle(composeTitle(routeTitle, suffixEnabled(snapshot)));
  }
}

/** `Reservas` → `Reservas · CTTAdmin`; no route title → `CTTAdmin`. */
export function composeTitle(routeTitle: string | undefined, withSuffix = true): string {
  const trimmed = routeTitle?.trim();
  if (!trimmed) {
    return APP_NAME;
  }
  return withSuffix ? `${trimmed} · ${APP_NAME}` : trimmed;
}

function suffixEnabled(snapshot: RouterStateSnapshot): boolean {
  let route = snapshot.root;
  while (route.firstChild) {
    route = route.firstChild;
  }
  return route.data['titleSuffix'] !== false;
}
