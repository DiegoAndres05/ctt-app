import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { form, FormField, minLength, required, submit, validate } from '@angular/forms/signals';
import { AuthService, RESET_PASSWORD_PATH } from '../../../core/auth/services/auth.service';
import { toAppError, type AppError } from '../../../core/error/error-handler';
import { AlertComponent } from '../../../shared/components/alert/alert.component';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';

/** Matches the minimum `complete_password_recovery` enforces (migration 075). */
const MIN_PASSWORD_LENGTH = 8;

type ResetState = 'verifying' | 'form' | 'invalid';

/** What the email link brought, read once from the URL. */
export interface RecoveryLink {
  tokenHash: string | null;
  code: string | null;
  /** Supabase Auth reports a used or expired link with `error` / `error_code`. */
  failed: boolean;
}

/** Reads the recovery link from the query string and the fragment Supabase Auth may use. */
export function readRecoveryLink(query: URLSearchParams, fragment: string | null): RecoveryLink {
  const hash = new URLSearchParams(fragment ?? '');
  const type = query.get('type');
  return {
    tokenHash: type === null || type === 'recovery' ? query.get('token_hash') : null,
    code: query.get('code'),
    failed: query.has('error') || hash.has('error') || hash.has('error_code'),
  };
}

/**
 * Landing page of the recovery email: opens the recovery session, then sets the new password.
 *
 * The link is consumed once and removed from the address bar, so the token does not stay in
 * the history. After the change the session is closed and the person signs in again.
 */
@Component({
  selector: 'app-reset-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField, RouterLink, AlertComponent, SpinnerComponent],
  styleUrl: '../auth-card.css',
  template: `
    <div class="auth-root">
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
            <h1>Nueva contraseña</h1>
            @if (state() === 'form') {
              <p class="subtitle">Elige la contraseña con la que vas a entrar al panel.</p>
            }
          </header>

          @switch (state()) {
            @case ('verifying') {
              <app-spinner label="Verificando el enlace…" />
            }
            @case ('invalid') {
              <app-alert kind="error">
                El enlace para restablecer la contraseña no es válido o ya expiró. Solicita uno
                nuevo.
              </app-alert>
              <a class="button-link primary" routerLink="/forgot-password">Solicitar otro enlace</a>
            }
            @case ('form') {
              <form class="fields" (submit)="onSubmit($event)" novalidate>
                <div class="field">
                  <label for="new-password">Nueva contraseña</label>
                  <input
                    id="new-password"
                    type="password"
                    autocomplete="new-password"
                    [formField]="passwordForm.newPassword"
                  />
                  <p class="hint">Mínimo {{ minLength }} caracteres.</p>
                  @if (passwordForm.newPassword().touched()) {
                    @for (failure of passwordForm.newPassword().errors(); track failure.kind) {
                      <p class="field-error">{{ failure.message }}</p>
                    }
                  }
                </div>

                <div class="field">
                  <label for="confirm-password">Repite la nueva contraseña</label>
                  <input
                    id="confirm-password"
                    type="password"
                    autocomplete="new-password"
                    [formField]="passwordForm.confirmPassword"
                  />
                  @if (passwordForm.confirmPassword().touched()) {
                    @for (failure of passwordForm.confirmPassword().errors(); track failure.kind) {
                      <p class="field-error">{{ failure.message }}</p>
                    }
                  }
                </div>

                <button
                  type="submit"
                  class="primary submit"
                  [disabled]="passwordForm().submitting()"
                  [attr.aria-busy]="passwordForm().submitting()"
                >
                  {{ passwordForm().submitting() ? 'Guardando…' : 'Guardar contraseña' }}
                </button>

                @if (error(); as failure) {
                  <app-alert kind="error">{{ failure.message }}</app-alert>
                }
              </form>
            }
          }

          <footer class="card-footer">
            <p>
              @if (state() === 'form') {
                <button type="button" class="link-button" (click)="onCancel()">
                  Cancelar y volver a iniciar sesión
                </button>
              } @else {
                <a routerLink="/login">Volver a iniciar sesión</a>
              }
            </p>
          </footer>
        </article>
      </main>
    </div>
  `,
})
export class ResetPasswordComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly minLength = MIN_PASSWORD_LENGTH;
  protected readonly state = signal<ResetState>('verifying');
  protected readonly error = signal<AppError | null>(null);

  protected readonly passwords = signal({ newPassword: '', confirmPassword: '' });
  protected readonly passwordForm = form(this.passwords, (passwords) => {
    required(passwords.newPassword, { message: 'Ingresa una nueva contraseña.' });
    minLength(passwords.newPassword, MIN_PASSWORD_LENGTH, {
      message: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    });
    validate(passwords.confirmPassword, ({ value, valueOf }) =>
      value() !== valueOf(passwords.newPassword)
        ? { kind: 'mismatch', message: 'Las contraseñas no coinciden.' }
        : undefined,
    );
  });

  async ngOnInit(): Promise<void> {
    const snapshot = this.route.snapshot;
    const link = readRecoveryLink(
      new URLSearchParams(
        Object.entries(snapshot.queryParams).map(([key, value]) => [key, String(value)]),
      ),
      snapshot.fragment,
    );
    const hasLink = Boolean(link.tokenHash || link.code) || link.failed;

    // The token is single-use: drop it from the address bar and the history either way.
    if (hasLink) {
      await this.router.navigateByUrl(RESET_PASSWORD_PATH, { replaceUrl: true });
    }

    if (link.failed) {
      this.state.set('invalid');
      return;
    }

    if (link.tokenHash || link.code) {
      try {
        await this.auth.beginPasswordRecovery(link);
        this.state.set('form');
      } catch {
        this.state.set('invalid');
      }
      return;
    }

    // A reload of this screen: the recovery session opened earlier is still usable.
    await this.auth.whenInitialized();
    this.state.set(this.auth.recoveryPending() && this.auth.session() ? 'form' : 'invalid');
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    this.error.set(null);

    await submit(this.passwordForm, async (passwords) => {
      let locked: boolean;
      try {
        ({ locked } = await this.auth.completePasswordRecovery(passwords.newPassword().value()));
      } catch (failure) {
        const appError = toAppError(failure);
        if (appError.code === 'RECOVERY_LINK_INVALID' || appError.code === 'SESSION_EXPIRED') {
          this.state.set('invalid');
        } else {
          this.error.set(appError);
        }
        return undefined;
      }

      // Nothing typed here should outlive the submission.
      this.passwords.set({ newPassword: '', confirmPassword: '' });
      await this.router.navigate(['/login'], {
        queryParams: { reason: locked ? 'password-reset-locked' : 'password-reset' },
      });
      return undefined;
    });
  }

  protected async onCancel(): Promise<void> {
    await this.auth.cancelPasswordRecovery();
    await this.router.navigateByUrl('/login');
  }
}
