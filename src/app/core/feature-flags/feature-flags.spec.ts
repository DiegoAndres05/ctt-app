import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { routes } from '../../app.routes';
import { AuthService } from '../auth/services/auth.service';
import { SupabaseService } from '../auth/services/supabase.service';
import { LoginComponent } from '../../features/auth/login/login.component';
import { RegisterComponent } from '../../features/auth/register/register.component';

describe('Public agency registration', () => {
  let enabled: boolean | null;
  let available: boolean;
  const registerAgency = vi.fn();
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    enabled = true;
    available = true;
    registerAgency.mockReset();
    const rpc = (name: string, args: { p_key: string }) => ({
      abortSignal: async () => {
        expect(name).toBe('feature_enabled');
        expect(args.p_key).toBe('agency_registration');
        if (!available) throw new Error('offline');
        return { data: enabled, error: null };
      },
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: SupabaseService, useValue: { client: { rpc } } },
        { provide: AuthService, useValue: { registerAgency } },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  async function waitFor(selector: string): Promise<HTMLElement> {
    return vi.waitFor(() => {
      harness.detectChanges();
      const element = harness.routeNativeElement?.querySelector<HTMLElement>(selector);
      expect(element).toBeTruthy();
      return element!;
    });
  }

  it('hides the link and redirects direct disabled navigation with an explanation', async () => {
    enabled = false;
    await harness.navigateByUrl('/register', LoginComponent);
    expect(TestBed.inject(Router).url).toBe('/login?reason=registration-unavailable');
    expect(harness.routeNativeElement?.textContent).toContain('no está disponible');
    expect(harness.routeNativeElement?.querySelector('a[href="/register"]')).toBeNull();
    enabled = true;
    window.dispatchEvent(new Event('focus'));
    await waitFor('a[href="/register"]');
    expect(harness.routeNativeElement?.textContent).not.toContain('no está disponible');
  });

  it('fails closed on a lost connection and on an absent result', async () => {
    available = false;
    await harness.navigateByUrl('/register', LoginComponent);
    available = true;
    enabled = null;
    await harness.navigateByUrl('/register', LoginComponent);
  });

  it('reads current state on a fresh screen and restores an open form after reactivation', async () => {
    await harness.navigateByUrl('/login', LoginComponent);
    await waitFor('a[href="/register"]');
    await harness.navigateByUrl('/register', RegisterComponent);
    await waitFor('#agency-name');
    enabled = false;
    window.dispatchEvent(new Event('focus'));
    await waitFor('app-alert');
    expect(harness.routeNativeElement?.querySelector('form')).toBeNull();
    enabled = true;
    window.dispatchEvent(new Event('focus'));
    await waitFor('#agency-name');
  });

  it.each(['before-submit', 'during-request'])('handles a disable %s', async (timing) => {
    await harness.navigateByUrl('/register', RegisterComponent);
    await waitFor('#agency-name');
    for (const [id, value] of Object.entries({
      'agency-name': 'Agencia',
      'full-name': 'Fundadora',
      email: 'f@example.test',
      password: 'password123',
    })) {
      const input = harness.routeNativeElement!.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    if (timing === 'before-submit') enabled = false;
    registerAgency.mockRejectedValue({ code: 'AGENCY_REGISTRATION_UNAVAILABLE' });
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() =>
      expect(TestBed.inject(Router).url).toBe('/login?reason=registration-unavailable'),
    );
    expect(registerAgency).toHaveBeenCalledTimes(timing === 'before-submit' ? 0 : 1);
  });
});
