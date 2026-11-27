import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { ConfirmService } from './confirm.service';

/**
 * Paints the requests of `ConfirmService` with the shared `<app-confirm-dialog>`.
 * Rendered once by the admin shell; screens never place it themselves.
 */
@Component({
  selector: 'app-confirm-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmDialogComponent],
  template: `
    @let request = confirm.pending();
    <app-confirm-dialog
      [open]="request !== null"
      [title]="request?.title ?? ''"
      [confirmLabel]="request?.confirmLabel ?? 'Confirmar'"
      [cancelLabel]="request?.cancelLabel ?? 'Volver'"
      [tone]="request?.tone ?? 'primary'"
      (confirmed)="confirm.settle(true)"
      (dismissed)="confirm.settle(false)"
    >
      @if (request?.details?.length) {
        <dl class="facts">
          @for (detail of request?.details ?? []; track detail.label) {
            <div>
              <dt>{{ detail.label }}</dt>
              <dd>{{ detail.value }}</dd>
            </div>
          }
        </dl>
      }
      <p>{{ request?.message }}</p>
    </app-confirm-dialog>
  `,
})
export class ConfirmHostComponent {
  protected readonly confirm = inject(ConfirmService);

  constructor() {
    const detach = this.confirm.attachHost();
    inject(DestroyRef).onDestroy(detach);
  }
}
