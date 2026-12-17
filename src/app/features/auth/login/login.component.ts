import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { email, form, FormField, required, submit } from '@angular/forms/signals';
import {
  AGENCY_REGISTRATION,
  FeatureFlagsService,
} from '../../../core/feature-flags/feature-flags.service';
import { AuthService } from '../../../core/auth/services/auth.service';
import type { LoginRedirectReason } from '../../../core/auth/guards/auth.guard';
import { toAppError, type AppError } from '../../../core/error/error-handler';
import { AlertComponent } from '../../../shared/components/alert/alert.component';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';

/** Explanations for a navigation that `authGuard` turned away. */
type LoginNotice =
  LoginRedirectReason | 'registration-unavailable' | 'password-reset' | 'password-reset-locked';
const REDIRECT_MESSAGES: Readonly<Record<LoginNotice, string>> = {
  'registration-unavailable': 'El registro de nuevas agencias no está disponible en este momento.',
  'password-reset': 'Tu contraseña se actualizó. Inicia sesión con la nueva.',
  'password-reset-locked':
    'Tu contraseña se actualizó, pero la cuenta sigue bloqueada por intentos fallidos. Podrás entrar con la nueva en unos minutos.',
  expired:
    'Tu sesión expiró por inactividad o alcanzó su duración máxima. Vuelve a iniciar sesión.',
  'missing-tenant': 'Tu sesión no tiene una organización asociada. Vuelve a iniciar sesión.',
};

/**
 * Sign-in screen (User Story 1).
 *
 * The form validates shape only — a missing address, a malformed one, an empty password. It
 * says nothing about whether an account exists, and the failure message is whatever
 * `toAppError` produced, which collapses every credential problem into one wording.
 */
@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField, RouterLink, AlertComponent, SpinnerComponent],
  host: { '(pointermove)': 'trackPointer($event)' },
  template: `
    <div class="login-root" [style.--mx]="pointer().x" [style.--my]="pointer().y">
      <div class="spotlight" aria-hidden="true"></div>

      <header class="topbar">
        <span class="brand">
          <span class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="8" />
              <path d="M4 12h16M12 4c2.4 2.6 2.4 13.4 0 16M12 4c-2.4 2.6-2.4 13.4 0 16" />
            </svg>
          </span>
          <span class="brand-name">CTTAdmin</span>
        </span>
      </header>

      <main class="stage">
        <article class="card">
          <header class="card-header">
            <h1>Iniciar sesión</h1>
            <p class="subtitle">Accede al panel de tu agencia.</p>
          </header>

          @if (redirectMessage(); as notice) {
            <app-alert kind="info">{{ notice }}</app-alert>
          }

          <form class="fields" (submit)="onSubmit($event)" novalidate>
            <div class="field">
              <label for="email">Correo corporativo</label>
              <input
                id="email"
                type="email"
                inputmode="email"
                autocomplete="username"
                placeholder="nombre@agencia.com"
                [formField]="loginForm.email"
              />
              @if (loginForm.email().touched() && loginForm.email().invalid()) {
                <p class="field-error">Ingresa un correo electrónico válido.</p>
              }
            </div>

            <div class="field">
              <div class="label-row">
                <label for="password">Contraseña</label>
                <a class="forgot" routerLink="/forgot-password">¿Olvidaste tu contraseña?</a>
              </div>
              <div class="password-wrap">
                <input
                  id="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="current-password"
                  placeholder="••••••••••••"
                  [formField]="loginForm.password"
                  (keyup)="checkCapsLock($event)"
                  (keydown)="checkCapsLock($event)"
                  (blur)="capsLock.set(false)"
                />
                <button
                  type="button"
                  class="toggle"
                  [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  [attr.aria-pressed]="showPassword()"
                  (click)="showPassword.set(!showPassword())"
                >
                  @if (showPassword()) {
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 9 4.5 10 7a12.6 12.6 0 0 1-3.2 4.3M6.6 6.6A12.4 12.4 0 0 0 2 12c1 2.5 5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"
                      />
                    </svg>
                  } @else {
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  }
                </button>
              </div>
              @if (loginForm.password().touched() && loginForm.password().invalid()) {
                <p class="field-error">Ingresa tu contraseña.</p>
              }
              @if (capsLock()) {
                <p class="caps-warning" role="status">Bloq Mayús activado</p>
              }
            </div>

            <button
              type="submit"
              class="primary submit"
              [disabled]="loginForm().submitting()"
              [attr.aria-busy]="loginForm().submitting()"
            >
              {{ loginForm().submitting() ? 'Verificando…' : 'Entrar' }}
            </button>

            @if (loginForm().submitting()) {
              <app-spinner label="Verificando credenciales…" />
            }

            @if (error(); as failure) {
              <app-alert kind="error">{{ failure.message }}</app-alert>
            }
          </form>

          @if (registrationEnabled()) {
            <footer class="card-footer">
              <p>¿Primera vez? <a routerLink="/register">Registrar mi agencia</a></p>
            </footer>
          }
        </article>
      </main>

      <footer class="bottombar">
        <span>© {{ year }} CTTAdmin</span>
        <span class="mono">Turismo B2B Suite</span>
      </footer>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .login-root {
      position: relative;
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      min-height: 100dvh;
      overflow-x: hidden;
      background: var(--color-bg);
    }

    /* Very light glow that follows the pointer (static at rest and on touch devices). */
    .spotlight {
      position: fixed;
      inset: 0;
      z-index: 0;
      pointer-events: none;
      background: radial-gradient(
        520px circle at var(--mx, 50%) var(--my, 42%),
        rgb(15 118 110 / 7%),
        transparent 65%
      );
    }

    .topbar,
    .bottombar {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-4);
      width: 100%;
      max-width: 80rem;
      margin-inline: auto;
      padding-inline: var(--space-4);
    }

    .topbar {
      padding-top: var(--space-6);
    }

    .bottombar {
      flex-wrap: wrap;
      padding-bottom: var(--space-6);
      color: var(--color-text-muted);
      font-size: var(--text-xs);
    }

    .mono {
      font-family: var(--font-mono);
      font-weight: var(--weight-medium);
    }

    .brand {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
    }

    .brand-mark {
      display: grid;
      place-items: center;
      width: 2rem;
      height: 2rem;
      border-radius: var(--radius-md);
      background: var(--color-primary);
      color: #fff;
    }

    .brand-mark svg {
      width: 1.15rem;
      height: 1.15rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
    }

    .brand-name {
      font-size: var(--text-xl);
      font-weight: var(--weight-semibold);
      letter-spacing: -0.01em;
    }

    .stage {
      position: relative;
      z-index: 1;
      display: flex;
      flex: 1;
      align-items: center;
      justify-content: center;
      padding: var(--space-8) var(--space-4);
    }

    .card {
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
      width: 100%;
      max-width: 27.5rem;
      padding: var(--space-6);
      border: 1px solid var(--color-border-strong);
      border-radius: 1.25rem;
      background: rgb(255 255 255 / 95%);
      backdrop-filter: blur(12px);
      box-shadow:
        0 10px 15px -3px rgb(15 23 42 / 8%),
        0 4px 6px -4px rgb(15 23 42 / 6%);
    }

    .card-header {
      display: grid;
      gap: var(--space-1);
    }

    h1 {
      margin: 0;
      font-size: 1.625rem;
      font-weight: var(--weight-semibold);
      letter-spacing: -0.015em;
    }

    .subtitle {
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--text-md);
    }

    .fields {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
    }

    .field {
      display: grid;
      gap: var(--space-1);
    }

    label {
      font-size: var(--text-xs);
      font-weight: var(--weight-medium);
      letter-spacing: 0.01em;
    }

    .label-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--space-2);
    }

    .forgot {
      font-size: var(--text-xs);
      font-weight: var(--weight-medium);
    }

    input {
      max-width: none;
      min-height: 2.75rem;
      padding-inline: var(--space-4);
    }

    input::placeholder {
      color: var(--color-text-subtle);
    }

    .password-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .password-wrap input {
      padding-right: 2.75rem;
    }

    .toggle {
      position: absolute;
      right: 0.375rem;
      width: 2rem;
      min-height: 2rem;
      height: 2rem;
      padding: 0;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-text-muted);
    }

    .toggle:hover:not(:disabled) {
      background: var(--color-surface-sunken);
      color: var(--color-text);
    }

    .toggle svg {
      width: 1.125rem;
      height: 1.125rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .field-error,
    .caps-warning {
      margin: 0;
      font-size: var(--text-xs);
    }

    .field-error {
      color: var(--color-danger);
    }

    .caps-warning {
      color: var(--color-warning);
    }

    .submit {
      justify-self: stretch;
      width: 100%;
      min-height: 2.875rem;
      margin-top: var(--space-1);
      box-shadow: 0 1px 2px rgb(15 23 42 / 8%);
    }

    .submit:active:not(:disabled) {
      transform: scale(0.99);
    }

    .card-footer {
      padding-top: var(--space-4);
      border-top: 1px solid var(--color-border);
    }

    .card-footer p {
      margin: 0;
      color: var(--color-text-muted);
      font-size: var(--text-md);
    }

    @media (min-width: 40rem) {
      .topbar,
      .bottombar {
        padding-inline: var(--space-8);
      }

      .card {
        padding: var(--space-8);
      }

      h1 {
        font-size: 2.125rem;
        line-height: 1.25;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .spotlight {
        background: radial-gradient(520px circle at 50% 42%, rgb(15 118 110 / 7%), transparent 65%);
      }
    }
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly registrationEnabled = inject(FeatureFlagsService).watch(AGENCY_REGISTRATION);

  /** Where to go after signing in; bound from the query string by the router. */
  readonly returnUrl = input<string | undefined>(undefined);
  readonly reason = input<LoginNotice | undefined>(undefined);

  protected readonly credentials = signal({ email: '', password: '' });

  protected readonly loginForm = form(this.credentials, (credentials) => {
    required(credentials.email);
    email(credentials.email);
    required(credentials.password);
  });

  protected readonly error = signal<AppError | null>(null);

  protected readonly showPassword = signal(false);
  protected readonly capsLock = signal(false);
  protected readonly pointer = signal({ x: '50%', y: '42%' });
  protected readonly year = new Date().getFullYear();

  protected trackPointer(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    this.pointer.set({ x: `${event.clientX}px`, y: `${event.clientY}px` });
  }

  protected checkCapsLock(event: KeyboardEvent): void {
    this.capsLock.set(event.getModifierState?.('CapsLock') ?? false);
  }

  protected readonly redirectMessage = () => {
    const reason = this.reason();
    if (reason === 'registration-unavailable' && this.registrationEnabled()) return null;
    return reason ? REDIRECT_MESSAGES[reason] : null;
  };

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set(null);

    await submit(this.loginForm, async (credentials) => {
      try {
        await this.auth.signIn(credentials.email().value(), credentials.password().value());
      } catch (failure) {
        // Deliberately not attached to a field: the server never says which input was wrong,
        // and pointing at one would invent information the response does not contain.
        this.error.set(toAppError(failure));
        return undefined;
      }

      await this.router.navigateByUrl(this.safeReturnUrl());
      return undefined;
    });
  }

  /**
   * Keeps the post-login redirect inside the application.
   *
   * `returnUrl` arrives from the query string, so an absolute or protocol-relative value would
   * turn the login screen into an open redirect.
   */
  private safeReturnUrl(): string {
    const target = this.returnUrl() ?? '/dashboard';
    return target.startsWith('/') && !target.startsWith('//') ? target : '/dashboard';
  }
}
