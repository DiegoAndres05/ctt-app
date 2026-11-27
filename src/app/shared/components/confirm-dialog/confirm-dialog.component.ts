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

/**
 * Modal confirmation for irreversible actions (cancel a reservation, void a voucher…).
 *
 * Built on the native `<dialog>` opened with `showModal()`: the browser traps focus, closes
 * on Escape and returns focus to the control that opened it. Escape and «Volver» never
 * confirm. Put a summary of what will change, and any field the action needs, in the content.
 */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="confirm-dialog"
      [attr.aria-labelledby]="titleId"
      (close)="onNativeClose()"
      (cancel)="onEscape($event)"
    >
      <h2 [id]="titleId">{{ title() }}</h2>
      <div class="body">
        <ng-content />
      </div>
      <div class="dialog-actions">
        <button type="button" (click)="dismiss()" [disabled]="busy()">{{ cancelLabel() }}</button>
        <button
          type="button"
          [class.danger-solid]="tone() === 'danger'"
          [class.primary]="tone() === 'primary'"
          [disabled]="confirmDisabled() || busy()"
          (click)="confirmed.emit()"
        >
          {{ confirmLabel() }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    .confirm-dialog {
      width: min(32rem, calc(100vw - 2rem));
      padding: 1.25rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      color: var(--color-text);
    }

    .confirm-dialog::backdrop {
      background: rgb(15 23 42 / 45%);
    }

    /* Opening only: the dialog rises slightly while the backdrop fades in. */
    .confirm-dialog[open] {
      animation: dialog-in var(--motion-base) var(--ease-standard);
    }

    .confirm-dialog[open]::backdrop {
      animation: backdrop-in var(--motion-base) var(--ease-standard);
    }

    @keyframes dialog-in {
      from {
        opacity: 0;
        transform: translateY(0.5rem) scale(0.98);
      }
    }

    @keyframes backdrop-in {
      from {
        opacity: 0;
      }
    }

    h2 {
      margin: 0 0 0.75rem;
      font-size: 1.1rem;
    }

    .body {
      display: grid;
      gap: 0.6rem;
    }

    .body ::ng-deep p {
      margin: 0;
    }

    .dialog-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 1.25rem;
    }

    /* button.danger-solid is part of the global button system (styles.scss). */
  `,
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly cancelLabel = input('Volver');
  readonly tone = input<'danger' | 'primary'>('danger');
  readonly confirmDisabled = input(false);
  readonly busy = input(false);

  readonly confirmed = output<void>();
  /** Escape, «Volver» or any other close that is not a confirmation. */
  readonly dismissed = output<void>();

  protected readonly titleId = `confirm-dialog-title-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.open() && !element.open) {
        element.showModal();
      } else if (!this.open() && element.open) {
        element.close();
      }
    });
  }

  protected dismiss(): void {
    this.dialog().nativeElement.close();
  }

  /** Escape must not close the dialog while the action is running. */
  protected onEscape(event: Event): void {
    if (this.busy()) {
      event.preventDefault();
    }
  }

  /** The dialog closed (Escape, «Volver», or the parent set `open` to false). */
  protected onNativeClose(): void {
    if (this.open()) {
      this.dismissed.emit();
    }
  }
}
