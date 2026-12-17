import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../../../core/auth/services/auth.service';
import { readRecoveryLink, ResetPasswordComponent } from './reset-password.component';

describe('readRecoveryLink', () => {
  it('reads the token_hash link of the panel email template', () => {
    const link = readRecoveryLink(new URLSearchParams('token_hash=abc&type=recovery'), null);
    expect(link).toEqual({ tokenHash: 'abc', code: null, failed: false });
  });

  it('ignores a token_hash meant for another kind of email', () => {
    const link = readRecoveryLink(new URLSearchParams('token_hash=abc&type=signup'), null);
    expect(link.tokenHash).toBeNull();
  });

  it('reads the PKCE code of the default Supabase template', () => {
    const link = readRecoveryLink(new URLSearchParams('code=xyz'), null);
    expect(link).toEqual({ tokenHash: null, code: 'xyz', failed: false });
  });

  it('flags the expired-link error Supabase Auth reports in the fragment', () => {
    const link = readRecoveryLink(
      new URLSearchParams(),
      'error=access_denied&error_code=otp_expired',
    );
    expect(link.failed).toBe(true);
  });
});

describe('ResetPasswordComponent', () => {
  let fixture: ComponentFixture<ResetPasswordComponent>;
  let router: Router;
  let auth: {
    beginPasswordRecovery: ReturnType<typeof vi.fn>;
    completePasswordRecovery: ReturnType<typeof vi.fn>;
    cancelPasswordRecovery: ReturnType<typeof vi.fn>;
    whenInitialized: ReturnType<typeof vi.fn>;
    recoveryPending: () => boolean;
    session: () => unknown;
  };

  interface Internals {
    state(): string;
    error(): { code: string } | null;
    passwords: { set(value: { newPassword: string; confirmPassword: string }): void };
    onSubmit(event: Event): Promise<void>;
  }

  async function open(
    queryParams: Record<string, string>,
    pending = false,
    linkWorks = true,
  ): Promise<Internals> {
    TestBed.resetTestingModule();
    auth = {
      beginPasswordRecovery: vi.fn(async () => {
        if (!linkWorks) {
          throw new Error('used link');
        }
      }),
      completePasswordRecovery: vi.fn(async () => ({ locked: false })),
      cancelPasswordRecovery: vi.fn(async () => undefined),
      whenInitialized: vi.fn(async () => undefined),
      recoveryPending: () => pending,
      session: () => (pending ? {} : null),
    };
    TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParams, fragment: null } } },
      ],
    });
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(ResetPasswordComponent);
    const component = fixture.componentInstance as unknown as Internals & {
      ngOnInit(): Promise<void>;
    };
    await component.ngOnInit();
    return component;
  }

  it('opens the recovery session from the link and drops the token from the URL', async () => {
    const component = await open({ token_hash: 'abc', type: 'recovery' });
    expect(auth.beginPasswordRecovery).toHaveBeenCalledWith(
      expect.objectContaining({ tokenHash: 'abc' }),
    );
    expect(router.navigateByUrl).toHaveBeenCalledWith('/reset-password', { replaceUrl: true });
    expect(component.state()).toBe('form');
  });

  it('shows the invalid-link state when the link cannot be verified', async () => {
    const component = await open({ token_hash: 'used', type: 'recovery' }, false, false);
    expect(component.state()).toBe('invalid');
  });

  it('treats a visit without link or pending recovery as invalid', async () => {
    const component = await open({});
    expect(auth.beginPasswordRecovery).not.toHaveBeenCalled();
    expect(component.state()).toBe('invalid');
  });

  it('keeps the form on a reload while the recovery is pending', async () => {
    const component = await open({}, true);
    expect(component.state()).toBe('form');
  });

  it('sets the password and sends the person to the login with a notice', async () => {
    const component = await open({ code: 'xyz' });
    component.passwords.set({ newPassword: 'BrandNewPass1!', confirmPassword: 'BrandNewPass1!' });
    await component.onSubmit(new Event('submit'));
    expect(auth.completePasswordRecovery).toHaveBeenCalledWith('BrandNewPass1!');
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { reason: 'password-reset' },
    });
  });

  it('tells the login the account is still locked', async () => {
    const component = await open({ code: 'xyz' });
    auth.completePasswordRecovery.mockResolvedValueOnce({ locked: true });
    component.passwords.set({ newPassword: 'BrandNewPass1!', confirmPassword: 'BrandNewPass1!' });
    await component.onSubmit(new Event('submit'));
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { reason: 'password-reset-locked' },
    });
  });

  it('does not submit mismatched passwords', async () => {
    const component = await open({ code: 'xyz' });
    component.passwords.set({ newPassword: 'BrandNewPass1!', confirmPassword: 'Different1!' });
    await component.onSubmit(new Event('submit'));
    expect(auth.completePasswordRecovery).not.toHaveBeenCalled();
  });

  it('falls back to the invalid state when the server refuses the recovery session', async () => {
    const component = await open({ code: 'xyz' });
    auth.completePasswordRecovery.mockRejectedValueOnce({ message: 'RECOVERY_LINK_INVALID' });
    component.passwords.set({ newPassword: 'BrandNewPass1!', confirmPassword: 'BrandNewPass1!' });
    await component.onSubmit(new Event('submit'));
    expect(component.state()).toBe('invalid');
  });
});
