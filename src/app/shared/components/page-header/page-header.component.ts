import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BackLinkComponent } from '../back-link/back-link.component';

/**
 * Header of a detail page (audit §8.3, PageHeader): back link, record type, reference as the
 * page title, state badges, a short meta line, the actions and, below, the case timeline.
 *
 * Content slots (attribute selectors on the projected element):
 * - `pageBadges`  · `<app-status-badge>` and derived flags, on the title line
 * - `pageMeta`    · one line of facts (dates, travellers, customer)
 * - `pageActions` · exactly one primary action (`.primary`, chosen by state — §8.7) followed by
 *                   at most a secondary button and `<app-action-menu>`
 * - `pageTimeline`· `<app-case-timeline>`
 *
 * The header never decides which actions exist: the page passes only what the person may do.
 */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackLinkComponent],
  template: `
    <header class="page-header">
      @if (backTo(); as to) {
        <app-back-link [to]="to" [label]="backLabel()" />
      }
      <div class="ph-row">
        <div class="ph-identity">
          @if (eyebrow()) {
            <p class="ph-eyebrow">{{ eyebrow() }}</p>
          }
          <div class="title-status">
            <h1>{{ title() }}</h1>
            <span class="badges"><ng-content select="[pageBadges]" /></span>
          </div>
          <div class="ph-meta"><ng-content select="[pageMeta]" /></div>
        </div>
        <div class="ph-actions"><ng-content select="[pageActions]" /></div>
      </div>
      <ng-content select="[pageTimeline]" />
    </header>
  `,
  styles: `
    .page-header {
      display: grid;
      gap: 0.6rem;
    }
    .ph-row {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 0.75rem 1.5rem;
    }
    .ph-identity {
      display: grid;
      gap: 0.3rem;
      min-width: 0;
    }
    .ph-eyebrow {
      margin: 0;
      color: var(--color-text-muted);
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    h1 {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .ph-meta {
      color: var(--color-text-muted);
      font-size: 0.9rem;
    }
    .ph-meta:empty {
      display: none;
    }
    .ph-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
    }
    .ph-actions:empty {
      display: none;
    }
    @media (max-width: 640px) {
      .ph-row {
        align-items: stretch;
      }
      .ph-actions {
        width: 100%;
      }
    }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  /** Record type above the title («Reserva», «Cotización»…). */
  readonly eyebrow = input<string | null>(null);
  /** Parent list for the back link; omitted, no back link is drawn. */
  readonly backTo = input<string | null>(null);
  readonly backLabel = input('Volver');
}
