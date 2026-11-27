import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'info' | 'error';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

export interface ToastOptions {
  kind?: ToastKind;
  /** Milliseconds before it closes on its own; 0 keeps it until the person closes it. */
  duration?: number;
}

/** Long enough to read a sentence twice (WCAG 2.2.1 lets the person close it earlier). */
export const TOAST_DURATION_MS = 6000;
/** Older toasts are dropped beyond this many, so the stack never covers the page. */
export const TOAST_MAX_VISIBLE = 3;

/**
 * Short confirmations of an action that already happened («Abono registrado», «Enlace copiado»).
 *
 * Success and info close on their own; errors stay until closed, because a failure the person
 * did not read is worse than an extra click. Errors about a form still belong next to the form
 * (`<app-alert>`): a toast is for feedback that has no better place on the screen.
 * `<app-toast-host>` (in the admin shell) renders them in an `aria-live="polite"` region.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly items = signal<Toast[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private nextId = 1;

  readonly toasts = this.items.asReadonly();

  show(message: string, options: ToastOptions = {}): number {
    const kind = options.kind ?? 'success';
    const duration = options.duration ?? (kind === 'error' ? 0 : TOAST_DURATION_MS);
    const id = this.nextId++;
    this.items.update((current) => {
      const next = [...current, { id, kind, message }];
      for (const dropped of next.slice(0, Math.max(0, next.length - TOAST_MAX_VISIBLE))) {
        this.clearTimer(dropped.id);
      }
      return next.slice(-TOAST_MAX_VISIBLE);
    });
    if (duration > 0) {
      this.timers.set(
        id,
        setTimeout(() => this.dismiss(id), duration),
      );
    }
    return id;
  }

  success(message: string): number {
    return this.show(message, { kind: 'success' });
  }

  info(message: string): number {
    return this.show(message, { kind: 'info' });
  }

  error(message: string): number {
    return this.show(message, { kind: 'error' });
  }

  dismiss(id: number): void {
    this.clearTimer(id);
    this.items.update((current) => current.filter((toast) => toast.id !== id));
  }

  private clearTimer(id: number): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
  }
}
