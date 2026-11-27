import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import type { CaseNode } from './case-trail';

/**
 * «Línea del caso» (audit §5, B-29): Solicitud → Pre-reserva → Cotización → Reserva, read-only.
 * Each reached stage shows its reference (a link, except the current page) and its state; an
 * unreached stage reads «Pendiente». Horizontal on wide screens, a vertical list on a phone.
 */
@Component({
  selector: 'app-case-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, StatusBadgeComponent],
  template: `
    <nav class="case-timeline" aria-label="Recorrido del caso">
      <ol>
        @for (node of nodes(); track node.stage) {
          <li [class.is-current]="node.current" [class.is-reached]="node.reference !== null">
            <span class="ct-stage">{{ node.label }}</span>
            @if (node.reference !== null) {
              <span class="ct-record">
                @if (node.link; as link) {
                  <a class="ct-ref" [routerLink]="link">{{ node.reference }}</a>
                } @else {
                  <span class="ct-ref" [attr.aria-current]="node.current ? 'page' : null">
                    {{ node.reference }}
                  </span>
                }
                @if (node.status) {
                  <app-status-badge [domain]="node.domain" [status]="node.status" />
                }
                @if (node.others > 0) {
                  <span class="ct-more">+{{ node.others }} más</span>
                }
              </span>
            } @else {
              <span class="ct-pending">Pendiente</span>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    ol {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      position: relative;
      display: grid;
      gap: 0.25rem;
      align-content: start;
      padding: 0.95rem 0.75rem 0 0;
      min-width: 0;
    }
    /* Rail and stage marker. */
    li::before {
      content: '';
      position: absolute;
      top: 0.3rem;
      left: 0;
      right: 0;
      border-top: 2px solid var(--color-border-strong);
    }
    li::after {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      width: 0.6rem;
      height: 0.6rem;
      border: 2px solid var(--color-border-control);
      border-radius: 50%;
      background: var(--color-surface);
    }
    li:last-child::before {
      display: none;
    }
    li.is-reached::before {
      border-top-color: var(--color-primary-border);
    }
    li.is-reached::after {
      border-color: var(--color-primary);
      background: var(--color-primary);
    }
    li.is-current::after {
      box-shadow: 0 0 0 3px var(--color-primary-soft);
    }
    .ct-stage {
      color: var(--color-text-muted);
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }
    .ct-record {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 0.45rem;
      align-items: center;
    }
    .ct-ref {
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .is-current .ct-ref {
      color: var(--color-text);
    }
    .ct-more,
    .ct-pending {
      color: var(--color-text-muted);
      font-size: 0.85rem;
    }
    @media (max-width: 640px) {
      ol {
        grid-template-columns: minmax(0, 1fr);
      }
      li {
        padding: 0 0 0.75rem 1.4rem;
      }
      li::before {
        top: 0.6rem;
        bottom: 0;
        left: 0.3rem;
        right: auto;
        border-top: 0;
        border-left: 2px solid var(--color-border-strong);
      }
      li.is-reached::before {
        border-left-color: var(--color-primary-border);
      }
    }
  `,
})
export class CaseTimelineComponent {
  readonly nodes = input.required<CaseNode[]>();
}
