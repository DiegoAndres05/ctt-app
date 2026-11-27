import { Injectable, signal } from '@angular/core';

/** One fact about the record the action touches («Referencia · RSV-00006»). */
export interface ConfirmDetail {
  label: string;
  value: string;
}

/** What the confirmation dialog shows: the record, the consequence and the two answers. */
export interface ConfirmRequest {
  title: string;
  /** Consequence in one or two sentences («El enlace público dejará de funcionar»). */
  message: string;
  /** Context of the record, shown as a short description list above the message. */
  details?: readonly ConfirmDetail[];
  confirmLabel: string;
  cancelLabel?: string;
  /** `danger` for irreversible or destructive actions; `primary` for the rest. */
  tone?: 'danger' | 'primary';
}

interface PendingConfirm extends ConfirmRequest {
  resolve: (confirmed: boolean) => void;
}

/**
 * Promise-based confirmation, the drop-in replacement for `window.confirm` (audit §13):
 * `if (!(await confirm.ask({...}))) return;` keeps the same semantics, now asynchronous.
 *
 * `<app-confirm-host>` (rendered once by the admin shell) paints the request with
 * `<app-confirm-dialog>`. Outside the shell — unit tests, a screen rendered on its own — no host
 * is attached and the service falls back to the native `window.confirm`, so nothing is ever
 * confirmed silently.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly current = signal<PendingConfirm | null>(null);
  private hosts = 0;

  /** The request the host should paint, or null when nothing is being asked. */
  readonly pending = this.current.asReadonly();

  ask(request: ConfirmRequest): Promise<boolean> {
    if (this.hosts === 0) {
      return Promise.resolve(window.confirm(`${request.title}\n\n${request.message}`));
    }
    // A new question replaces an unanswered one: the old one counts as «no».
    this.current()?.resolve(false);
    return new Promise<boolean>((resolve) => {
      this.current.set({ ...request, resolve });
    });
  }

  /** Called by the host with the person's answer. */
  settle(confirmed: boolean): void {
    const pending = this.current();
    if (!pending) {
      return;
    }
    this.current.set(null);
    pending.resolve(confirmed);
  }

  /** @internal Host lifecycle: while at least one host is attached, dialogs replace `confirm`. */
  attachHost(): () => void {
    this.hosts += 1;
    return () => {
      this.hosts = Math.max(0, this.hosts - 1);
      if (this.hosts === 0) {
        this.settle(false);
      }
    };
  }
}
