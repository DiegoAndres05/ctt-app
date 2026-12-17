import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

/**
 * Live region for `ToastService`. The region is always in the DOM (empty when there is
 * nothing to say) so screen readers announce each new message politely; every toast can be
 * closed with its own button, and none of them takes focus.
 */
@Component({
  selector: 'app-toast-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-region" aria-live="polite" aria-relevant="additions text">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [attr.data-kind]="toast.kind">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            @switch (toast.kind) {
              @case ('success') {
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              }
              @case ('error') {
                <path d="M12 7v6M12 16.5v.5" />
                <circle cx="12" cy="12" r="9" />
              }
              @default {
                <path d="M12 11v6M12 7.5v.5" />
                <circle cx="12" cy="12" r="9" />
              }
            }
          </svg>
          <p>{{ toast.message }}</p>
          <button
            type="button"
            class="close"
            aria-label="Cerrar aviso"
            (click)="toasts.dismiss(toast.id)"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-region {
      position: fixed;
      z-index: 70;
      /* Top right, just under the top bar (3.25rem), so «Cerrar sesión» stays visible. */
      top: 4rem;
      right: 1rem;
      display: grid;
      gap: 0.5rem;
      width: min(24rem, calc(100vw - 2rem));
      pointer-events: none;
    }
    .toast {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 0.6rem;
      align-items: start;
      padding: 0.7rem 0.5rem 0.7rem 0.85rem;
      border: 1px solid var(--color-border-strong);
      border-left: 3px solid var(--toast-accent, var(--color-info));
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      box-shadow: 0 8px 24px rgb(15 23 42 / 14%);
      pointer-events: auto;
      animation: toast-in var(--motion-slow) var(--ease-standard);
    }
    .toast[data-kind='success'] {
      --toast-accent: var(--color-success);
    }
    .toast[data-kind='error'] {
      --toast-accent: var(--color-danger);
    }
    .toast > svg {
      width: 1.15rem;
      height: 1.15rem;
      margin-top: 0.1rem;
      color: var(--toast-accent, var(--color-info));
    }
    svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    p {
      margin: 0;
      font-size: 0.9rem;
      line-height: 1.4;
      overflow-wrap: anywhere;
    }
    .close {
      min-height: 2rem;
      width: 2rem;
      margin: -0.3rem 0;
      padding: 0;
      border-color: transparent;
      background: transparent;
      color: var(--color-text-muted);
    }
    .close svg {
      width: 1rem;
      height: 1rem;
    }
    @keyframes toast-in {
      from {
        opacity: 0;
        transform: translateY(-0.5rem);
      }
    }
    @media (max-width: 640px) {
      /* The top bar wraps onto two lines here; a short toast over it beats one over the form. */
      .toast-region {
        top: 0.75rem;
        right: 1rem;
        left: 1rem;
        width: auto;
      }
    }
  `,
})
export class ToastHostComponent {
  protected readonly toasts = inject(ToastService);
}
