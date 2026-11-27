import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, required, submit } from '@angular/forms/signals';
import { toAppError, type AppError } from '../../../../core/error/error-handler';
import { QuotationService } from '../../../../core/quotations/services/quotation.service';
import { AlertComponent } from '../../../../shared/components/alert/alert.component';
import { SpinnerComponent } from '../../../../shared/components/spinner/spinner.component';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import type { UnsavedChangesHost } from '../../../../shared/components/unsaved-changes.guard';

/**
 * «Condiciones de cotización» (audit B-21, H-24): the organization's terms template, the text
 * new quotations start with. Same reads and RPC as the section it replaces inside each
 * quotation (`quotation_defaults` / `upsert_quotation_defaults`), now under Configuración,
 * which only administrators reach (`roleGuard('admin')`, as before `isAdmin()`).
 */
@Component({
  selector: 'app-quotation-terms',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AlertComponent, FormField, SpinnerComponent],
  template: `
    <div class="stack">
      <header class="page-head">
        <h1>Condiciones de cotización</h1>
        <p class="hint">
          Texto con el que empiezan las cotizaciones nuevas de la organización. Cada cotización
          puede ajustar sus condiciones antes de emitirse; las ya emitidas no cambian.
        </p>
      </header>

      @if (loading()) {
        <app-spinner label="Cargando plantilla…" />
      } @else {
        @if (error(); as failure) {
          <app-alert kind="error">{{ failure.message }}</app-alert>
        }
        <form class="section" (submit)="onSave($event)" novalidate>
          <div class="field">
            <label class="req" for="defaults-terms">Condiciones por defecto</label>
            <textarea
              id="defaults-terms"
              rows="12"
              aria-describedby="defaults-terms-hint"
              [formField]="termsForm.terms"
            ></textarea>
            @if (termsForm.terms().touched() && termsForm.terms().invalid()) {
              <p class="field-error">Faltan las condiciones de la propuesta.</p>
            } @else {
              <p class="hint" id="defaults-terms-hint">
                Vigencia, formas de pago, políticas de cancelación y lo que deba aceptar el cliente.
              </p>
            }
          </div>
          <div class="form-actions">
            <button class="primary" type="submit" [disabled]="saving()">
              {{ saving() ? 'Guardando…' : 'Guardar plantilla' }}
            </button>
          </div>
        </form>
      }
    </div>
  `,
  styles: `
    .stack {
      display: grid;
      gap: 1rem;
      max-width: 52rem;
    }
  `,
})
export class QuotationTermsComponent implements UnsavedChangesHost {
  private readonly quotes = inject(QuotationService);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<AppError | null>(null);
  protected readonly draft = signal({ terms: '' });
  protected readonly termsForm = form(this.draft, (fields) => {
    required(fields.terms, { message: 'Faltan las condiciones de la propuesta.' });
  });

  private baseline = '';

  constructor() {
    void this.load();
  }

  hasUnsavedChanges(): boolean {
    return !this.loading() && this.draft().terms !== this.baseline;
  }

  protected async onSave(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set(null);
    await submit(this.termsForm, async (fields) => {
      this.saving.set(true);
      try {
        const terms = fields.terms().value();
        await this.quotes.saveDefaults(terms);
        this.baseline = terms;
        this.toast.success('La plantilla de condiciones se guardó.');
      } catch (failure) {
        this.error.set(toAppError(failure));
      } finally {
        this.saving.set(false);
      }
      return undefined;
    });
  }

  private async load(): Promise<void> {
    try {
      const terms = (await this.quotes.getDefaults()) ?? '';
      this.draft.set({ terms });
      this.baseline = terms;
    } catch (failure) {
      this.error.set(toAppError(failure));
    } finally {
      this.loading.set(false);
    }
  }
}
