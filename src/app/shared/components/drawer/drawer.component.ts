import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

let nextId = 0;

/** Selector of the first control that should take focus when the panel opens. */
const FIRST_FIELD =
  'input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled)';

/** Closing animation length; matches `--motion-base` and is skipped with reduced motion. */
const CLOSE_FALLBACK_MS = 260;

/**
 * Side panel for secondary forms (register a payment, new version, add a service…): it keeps
 * the page readable while the form is closed and the context visible while it is open.
 *
 * Built on the native `<dialog>` opened with `showModal()`, like `<app-confirm-dialog>`: the
 * browser traps focus, makes the page inert and returns focus to the opener on close. On open
 * the first field takes focus. Escape, the close button and a click on the backdrop close it,
 * except while `busy` (the action is running). It slides in from the right (full screen on a
 * phone) and the motion disappears with `prefers-reduced-motion`.
 */
@Component({
  selector: 'app-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="drawer"
      [attr.aria-labelledby]="titleId"
      [attr.aria-describedby]="description() ? descriptionId : null"
      (cancel)="onCancel($event)"
      (close)="onNativeClose()"
    >
      <div class="drawer-panel">
        <header class="drawer-head">
          <div>
            <h2 [id]="titleId">{{ title() }}</h2>
            @if (description()) {
              <p class="hint" [id]="descriptionId">{{ description() }}</p>
            }
          </div>
          <button
            type="button"
            class="drawer-close"
            aria-label="Cerrar panel"
            [disabled]="busy()"
            (click)="requestClose()"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
          </button>
        </header>
        <div class="drawer-body">
          <ng-content />
        </div>
        <footer class="drawer-foot">
          <ng-content select="[drawerActions]" />
        </footer>
      </div>
    </dialog>
  `,
  styleUrl: './drawer.component.scss',
})
export class DrawerComponent {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
  /** While true the panel cannot be closed (the action it hosts is running). */
  readonly busy = input(false);

  /** Escape, the close button or the backdrop: the parent sets `open` to false. */
  readonly closed = output<void>();

  protected readonly titleId = `drawer-title-${nextId}`;
  protected readonly descriptionId = `drawer-description-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private closing = false;

  constructor() {
    // Pointer-only shortcut (Escape and the close button cover the keyboard), so it is bound
    // here rather than as a template (click) on a non-focusable element.
    effect((onCleanup) => {
      const element = this.dialog().nativeElement;
      const listener = (event: MouseEvent): void => this.onBackdropClick(event);
      element.addEventListener('click', listener);
      onCleanup(() => element.removeEventListener('click', listener));
    });
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.open() && !element.open) {
        this.closing = false;
        element.classList.remove('is-closing');
        element.showModal();
        element.querySelector<HTMLElement>(`.drawer-body :is(${FIRST_FIELD})`)?.focus();
      } else if (!this.open() && element.open) {
        this.animateClose(element);
      }
    });
  }

  protected requestClose(): void {
    if (!this.busy()) {
      this.closed.emit();
    }
  }

  protected onCancel(event: Event): void {
    // Escape: the parent decides (through `open`), so the closing can be animated.
    event.preventDefault();
    this.requestClose();
  }

  /** A click whose target is the `<dialog>` itself landed on the backdrop, outside the panel. */
  private onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.requestClose();
    }
  }

  /** Closed by the browser (e.g. a form with method="dialog"): keep the parent in sync. */
  protected onNativeClose(): void {
    if (this.open() && !this.closing) {
      this.closed.emit();
    }
  }

  private animateClose(element: HTMLDialogElement): void {
    if (this.closing) {
      return;
    }
    this.closing = true;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finish = (): void => {
      element.classList.remove('is-closing');
      if (element.open) {
        element.close();
      }
      this.closing = false;
    };
    if (reduced) {
      finish();
      return;
    }
    element.classList.add('is-closing');
    setTimeout(finish, CLOSE_FALLBACK_MS);
  }
}
