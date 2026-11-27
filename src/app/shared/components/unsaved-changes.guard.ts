import { inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { ConfirmService } from './confirm-dialog/confirm.service';

/** A form screen that can warn before the collaborator leaves with pending edits. */
export interface UnsavedChangesHost {
  hasUnsavedChanges(): boolean;
}

export const unsavedChangesGuard: CanDeactivateFn<UnsavedChangesHost> = (component) => {
  if (!component?.hasUnsavedChanges?.()) {
    return true;
  }
  return inject(ConfirmService).ask({
    title: '¿Salir sin guardar?',
    message: 'Hay cambios sin guardar. Si sales, se perderán.',
    confirmLabel: 'Salir sin guardar',
    cancelLabel: 'Seguir editando',
    tone: 'danger',
  });
};
