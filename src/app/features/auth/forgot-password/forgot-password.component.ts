import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { email, form, FormField, required, submit } from '@angular/forms/signals';
import { AuthService } from '../../../core/auth/services/auth.service';
import { toAppError, type AppError } from '../../../core/error/error-handler';
import { AlertComponent } from '../../../shared/components/alert/alert.component';

/**
 * «¿Olvidaste tu contraseña?»: asks Supabase Auth to email a recovery link.
 *
 * The confirmation reads the same whether or not the address has an account, so the screen
 * cannot be used to find out which addresses do.
 */
@Component({
  selector: 'app-forgot-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField, RouterLink, AlertComponent],
  styleUrl: '../auth-card.css',
  template: `
    <div class="auth-root">
      <header class="topbar">
        <a class="brand" routerLink="/login">
          <span class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="8" />
              <path d="M4 12h16M12 4c2.4 2.6 2.4 13.4 0 16M12 4c-2.4 2.6-2.4 13.4 0 16" />
            </svg>
          </span>
          <span class="brand-name">CTTAdmin</span>
        </a>
      </header>

      <main class="stage">
        <article class="card">
          <header class="card-header">
            <h1>Recuperar contraseña</h1>
            <p class="subtitle">
              Escribe tu correo corporativo y te enviaremos un enlace para crear una nueva.
            </p>
          </header>

          @if (sent()) {
            <app-alert kind="success">
              Si el correo pertenece a una cuenta, te enviamos un enlace para restablecer la
              contraseña. Vence en 1 hora. Revisa también la carpeta de spam.
            </app-alert>
          } @else {
            <form class="fields" (submit)="onSubmit($event)" novalidate>
              <div class="field">
                <label for="email">Correo corporativo</label>
                <input
                  id="email"
                  type="email"
                  inputmode="email"
                  autocomplete="username"
                  placeholder="nombre@agencia.com"
                  [formField]="recoveryForm.email"
                />
                @if (recoveryForm.email().touched() && recoveryForm.email().invalid()) {
                  <p class="field-error">Ingresa un correo electrónico válido.</p>
                }
              </div>

              <button
                type="submit"
                class="primary submit"
                [disabled]="recoveryForm().submitting()"
                [attr.aria-busy]="recoveryForm().submitting()"
              >
                {{ recoveryForm().submitting() ? 'Enviando…' : 'Enviar enlace' }}
              </button>

              @if (error(); as failure) {
                <app-alert kind="error">{{ failure.message }}</app-alert>
              }
            </form>
          }

          <footer class="card-footer">
            <p><a routerLink="/login">Volver a iniciar sesión</a></p>
          </footer>
        </article>
      </main>
    </div>
  `,
})
export class ForgotPasswordComponent {
  private readonly auth = inject(AuthService);

  protected readonly model = signal({ email: '' });
  protected readonly recoveryForm = form(this.model, (fields) => {
    required(fields.email);
    email(fields.email);
  });

  protected readonly sent = signal(false);
  protected readonly error = signal<AppError | null>(null);

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set(null);

    await submit(this.recoveryForm, async (fields) => {
      try {
        await this.auth.requestPasswordRecovery(fields.email().value());
        this.sent.set(true);
      } catch (failure) {
        this.error.set(toAppError(failure));
      }
      return undefined;
    });
  }
}
