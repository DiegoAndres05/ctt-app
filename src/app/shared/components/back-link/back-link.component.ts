import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ListReturnMemory } from './list-return-memory';

/**
 * «← Volver a …» link for detail, edit and create screens. It always points at the real
 * parent route (works when the screen was opened from a direct URL) and restores the filters
 * the list had the last time it was shown in this visit.
 */
@Component({
  selector: 'app-back-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <a class="back-link" [routerLink]="to()" [queryParams]="query()">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
      <span>{{ label() }}</span>
    </a>
  `,
  styles: `
    :host {
      display: block;
      justify-self: start;
    }
    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      min-height: 2rem;
      margin-left: -0.4rem;
      padding: 0.2rem 0.55rem 0.2rem 0.3rem;
      border-radius: var(--radius-md);
      color: var(--color-text-muted);
      font-size: 0.875rem;
      font-weight: 600;
      text-decoration: none;
      transition:
        color var(--motion-fast) var(--ease-standard),
        background-color var(--motion-fast) var(--ease-standard);
    }
    .back-link:hover {
      color: var(--color-primary);
      background: var(--color-primary-tint);
    }
    svg {
      width: 1rem;
      height: 1rem;
      flex: none;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
      transition: transform var(--motion-fast) var(--ease-standard);
    }
    .back-link:hover svg {
      transform: translateX(-2px);
    }
    @media (max-width: 640px) {
      .back-link {
        min-height: 2.5rem;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .back-link:hover svg {
        transform: none;
      }
    }
  `,
})
export class BackLinkComponent {
  private readonly memory = inject(ListReturnMemory);

  /** Parent route, e.g. `/sales/reservations`. */
  readonly to = input.required<string>();
  /** Visible text, e.g. «Volver a reservas». */
  readonly label = input.required<string>();

  protected readonly query = computed(() => this.memory.queryFor(this.to()));
}
