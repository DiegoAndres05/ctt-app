import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { roleLabel } from '../../core/auth/models/user.model';
import { AuthService } from '../../core/auth/services/auth.service';
import { SupabaseService } from '../../core/auth/services/supabase.service';
import { AlertComponent } from '../components/alert/alert.component';
import { ListReturnMemory } from '../components/back-link/list-return-memory';
import {
  SidebarNavComponent,
  readSidebarCollapsed,
  writeSidebarCollapsed,
} from './sidebar-nav.component';
import { VerifiedNoticeComponent } from './verified-notice/verified-notice.component';
import { ConfirmHostComponent } from '../components/confirm-dialog/confirm-host.component';
import { ToastHostComponent } from '../components/toast/toast-host.component';
import { GlobalSearchComponent } from './global-search/global-search.component';

const NARROW_QUERY = '(max-width: 959px)';

/**
 * Authenticated frame: sidebar, identity bar, and the screen outlet.
 * Login, register, and mandatory password change stay outside this component.
 */
@Component({
  selector: 'app-admin-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    SidebarNavComponent,
    AlertComponent,
    VerifiedNoticeComponent,
    ConfirmHostComponent,
    ToastHostComponent,
    GlobalSearchComponent,
  ],
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    <a class="skip-link" href="#contenido" (click)="skipToContent($event)">Saltar al contenido</a>
    <div
      class="shell"
      [class.collapsed]="collapsed() && !narrow()"
      [class.narrow]="narrow()"
      [class.drawer-open]="narrow() && drawerOpen()"
    >
      @if (narrow()) {
        <button
          type="button"
          class="backdrop"
          tabindex="-1"
          aria-hidden="true"
          [class.open]="drawerOpen()"
          (click)="closeDrawer(true)"
        ></button>
      }
      <div
        #sidebarSlot
        id="app-sidebar"
        class="sidebar-slot"
        [class.open]="!narrow() || drawerOpen()"
        [attr.inert]="narrow() && !drawerOpen() ? '' : null"
      >
        <app-sidebar-nav
          [collapsed]="collapsed() && !narrow()"
          [collapsible]="!narrow()"
          [organizationName]="organizationName()"
          (navigated)="closeDrawer(false)"
          (closeRequest)="closeDrawer(true)"
          (collapseChange)="setCollapsed($event)"
          (signOut)="onSignOut()"
        />
      </div>

      <div class="main" [attr.inert]="narrow() && drawerOpen() ? '' : null">
        <header class="topbar">
          @if (narrow()) {
            <button
              #menuButton
              type="button"
              class="menu-toggle"
              aria-controls="app-sidebar"
              [attr.aria-expanded]="drawerOpen()"
              (click)="toggleDrawer()"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
              <span>Menú</span>
            </button>
          } @else {
            <button
              type="button"
              class="menu-toggle"
              aria-controls="app-sidebar"
              [attr.aria-expanded]="!collapsed()"
              (click)="toggleCollapsed()"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                @if (collapsed()) {
                  <path d="M10 6l6 6-6 6" />
                } @else {
                  <path d="M14 6l-6 6 6 6" />
                }
              </svg>
              <span>{{ collapsed() ? 'Expandir menú' : 'Contraer menú' }}</span>
            </button>
          }

          <app-global-search />

          @if (auth.user(); as identity) {
            <p class="identity">
              <span>{{ auth.profile()?.full_name || identity.email }}</span>
              <span>{{ roleLabel(identity.role) }}</span>
              <span>{{ organizationName() || identity.organizationId }}</span>
            </p>
          }

          <button type="button" class="sign-out" (click)="onSignOut()">Cerrar sesión</button>
        </header>

        @if (denied()) {
          <div class="denied">
            <app-alert kind="error">No tienes permisos para realizar esta acción.</app-alert>
          </div>
        }

        <main #content id="contenido" class="content" tabindex="-1">
          <app-verified-notice />
          <router-outlet />
        </main>
      </div>
    </div>
    <app-confirm-host />
    <app-toast-host />
  `,
  styles: `
    .shell {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 16rem minmax(0, 1fr);
      background: var(--color-bg);
    }

    .shell.collapsed {
      grid-template-columns: 4.75rem minmax(0, 1fr);
    }

    .shell.narrow {
      grid-template-columns: minmax(0, 1fr);
    }

    .sidebar-slot {
      position: sticky;
      top: 0;
      align-self: start;
      height: 100vh;
    }

    /*
     * Phone and tablet drawer. Closed, it slides out and becomes hidden (visibility waits for
     * the slide to finish), so nothing inside can be tabbed to; open, it slides in at once.
     */
    .narrow .sidebar-slot {
      position: fixed;
      z-index: 30;
      inset: 0 auto 0 0;
      width: min(16rem, 86vw);
      height: 100dvh;
      transform: translateX(-100%);
      opacity: 0.6;
      visibility: hidden;
      box-shadow: none;
      transition:
        transform var(--motion-base) var(--ease-exit),
        opacity var(--motion-base) var(--ease-exit),
        box-shadow var(--motion-base) var(--ease-exit),
        visibility 0s linear var(--motion-base);
    }

    .narrow .sidebar-slot.open {
      transform: none;
      opacity: 1;
      visibility: visible;
      box-shadow: 0 0 2.5rem rgb(15 23 42 / 28%);
      transition:
        transform var(--motion-slow) var(--ease-standard),
        opacity var(--motion-slow) var(--ease-standard),
        box-shadow var(--motion-slow) var(--ease-standard),
        visibility 0s linear 0s;
    }

    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 20;
      /* Global buttons use justify-self: start, which shrinks a fixed grid child to 0 width. */
      justify-self: stretch;
      align-self: stretch;
      min-height: 0;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: rgb(15 23 42 / 45%);
      cursor: default;
      opacity: 0;
      visibility: hidden;
      transition:
        opacity var(--motion-base) var(--ease-exit),
        visibility 0s linear var(--motion-base);
    }

    .backdrop.open {
      opacity: 1;
      visibility: visible;
      transition:
        opacity var(--motion-slow) var(--ease-standard),
        visibility 0s linear 0s;
    }

    .backdrop:hover:not(:disabled) {
      background: rgb(15 23 42 / 45%);
    }

    .main {
      min-width: 0;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto 1fr;
    }

    .topbar {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.45rem 1.25rem;
      background: var(--color-surface);
      border-bottom: 1px solid var(--color-border);
      min-height: 3.25rem;
    }

    .topbar > button {
      flex: none;
      white-space: nowrap;
    }

    .menu-toggle svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .identity {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem 0.8rem;
      margin: 0;
      /* Keeps room for the name next to the search before either one shrinks. */
      flex: 1 1 8rem;
      min-width: 0;
      font-size: 0.85rem;
      color: var(--color-text-muted);
    }

    .identity span + span::before {
      content: '·';
      margin-right: 0.8rem;
      color: var(--color-text-subtle);
    }

    .denied,
    .content {
      padding: 0.9rem 1.35rem 1.5rem;
    }

    .denied {
      padding-bottom: 0;
    }

    /* Each screen fades in when it replaces the previous one (opacity only: no layout shift). */
    .content > router-outlet + * {
      animation: screen-in var(--motion-slow) var(--ease-standard);
    }

    @keyframes screen-in {
      from {
        opacity: 0;
      }
    }

    /* With the search in the bar, below 1280 px only the name fits; role and agency are in the
       sidebar. */
    @media (max-width: 1279px) {
      .identity {
        flex-wrap: nowrap;
      }

      .identity span + span {
        display: none;
      }

      .identity span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    @media (max-width: 640px) {
      .topbar {
        flex-wrap: wrap;
        padding: 0.45rem 0.75rem;
        gap: 0.5rem;
      }

      /* The search has its own line here, so the name takes whatever the buttons leave. */
      .identity {
        flex-basis: 0;
      }

      .topbar button {
        padding-inline: 0.7rem;
        font-size: 0.875rem;
      }

      .denied,
      .content {
        padding: 0.75rem 0.75rem 1.25rem;
      }
    }
  `,
})
export class AdminShellComponent {
  protected readonly auth = inject(AuthService);
  private readonly supabase = inject(SupabaseService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly menuButton = viewChild<ElementRef<HTMLButtonElement>>('menuButton');
  private readonly sidebarSlot = viewChild<ElementRef<HTMLElement>>('sidebarSlot');
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');

  protected readonly roleLabel = roleLabel;
  protected readonly collapsed = signal(readSidebarCollapsed());
  protected readonly narrow = signal(false);
  protected readonly drawerOpen = signal(false);
  protected readonly organizationName = signal<string | null>(null);

  private readonly query = toSignal(this.router.routerState.root.queryParamMap, {
    initialValue: this.router.routerState.root.snapshot.queryParamMap,
  });

  protected readonly denied = () => this.query().get('denied') === '1';

  constructor() {
    // Created with the shell so it sees every list visit before a detail screen asks for it.
    inject(ListReturnMemory);

    const media = window.matchMedia(NARROW_QUERY);
    this.narrow.set(media.matches);
    const onChange = (event: MediaQueryListEvent) => {
      this.narrow.set(event.matches);
      if (event.matches) {
        this.drawerOpen.set(false);
      }
    };
    media.addEventListener('change', onChange);
    this.destroyRef.onDestroy(() => media.removeEventListener('change', onChange));

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.closeDrawer(false));

    effect(() => {
      const organizationId = this.auth.organizationId();
      if (!organizationId) {
        return;
      }
      untracked(() => {
        void this.loadOrganization(organizationId);
      });
    });
  }

  /** Opens or closes the phone drawer; opening moves focus to its first link. */
  protected toggleDrawer(): void {
    if (this.drawerOpen()) {
      this.closeDrawer(true);
      return;
    }
    this.drawerOpen.set(true);
    afterNextRender(
      () => {
        const first = this.sidebarSlot()?.nativeElement.querySelector<HTMLElement>(
          'a[href], button:not([disabled])',
        );
        first?.focus();
      },
      { injector: this.injector },
    );
  }

  /** Closes the drawer; `restoreFocus` returns focus to «Menú» (Escape, backdrop, toggle). */
  protected closeDrawer(restoreFocus: boolean): void {
    if (!this.drawerOpen()) {
      return;
    }
    this.drawerOpen.set(false);
    if (restoreFocus) {
      afterNextRender(() => this.menuButton()?.nativeElement.focus(), {
        injector: this.injector,
      });
    }
  }

  /**
   * «Saltar al contenido». Handled in code because `<base href="/">` would resolve the bare
   * `#contenido` fragment against the app root and leave the current screen.
   */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    const main = this.content()?.nativeElement;
    main?.focus();
    main?.scrollIntoView({ block: 'start' });
  }

  protected onEscape(): void {
    if (this.narrow() && this.drawerOpen()) {
      this.closeDrawer(true);
    }
  }

  protected toggleCollapsed(): void {
    this.setCollapsed(!this.collapsed());
  }

  protected setCollapsed(next: boolean): void {
    this.collapsed.set(next);
    writeSidebarCollapsed(next);
  }

  protected async onSignOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl('/login');
  }

  private async loadOrganization(organizationId: string): Promise<void> {
    const { data } = await this.supabase.client
      .from('organizations')
      .select('name')
      .eq('id', organizationId)
      .maybeSingle<{ name: string }>();
    this.organizationName.set(data?.name ?? null);
  }
}
