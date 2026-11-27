import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DrawerComponent } from './drawer.component';

@Component({
  imports: [DrawerComponent],
  template: `
    <app-drawer
      [open]="open()"
      title="Registrar abono"
      description="Reserva RSV-00006"
      [busy]="busy()"
      (closed)="closes = closes + 1; open.set(false)"
    >
      <label for="amount">Monto</label>
      <input id="amount" type="number" />
      <button drawerActions type="button">Registrar abono</button>
    </app-drawer>
  `,
})
class HostComponent {
  readonly open = signal(false);
  readonly busy = signal(false);
  closes = 0;
}

describe('DrawerComponent', () => {
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  const original = { showModal: proto['showModal'], close: proto['close'] };
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    // jsdom has <dialog> but not the modal API: emulate the `open` attribute it toggles.
    proto['showModal'] = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto['close'] = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    // Reduced motion: the panel closes at once instead of waiting for its animation.
    window.matchMedia = ((query: string) =>
      ({
        matches: query.includes('reduce'),
        media: query,
      }) as MediaQueryList) as typeof window.matchMedia;
  });

  afterEach(() => {
    proto['showModal'] = original.showModal;
    proto['close'] = original.close;
    window.matchMedia = originalMatchMedia;
  });

  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const host = fixture.componentInstance;
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
    return { fixture, host, dialog };
  }

  it('opens as a labelled modal and focuses the first field', () => {
    const { fixture, host, dialog } = render();
    expect(dialog.open).toBe(false);

    host.open.set(true);
    fixture.detectChanges();

    expect(dialog.open).toBe(true);
    const titleId = dialog.getAttribute('aria-labelledby');
    expect(dialog.querySelector(`#${titleId}`)?.textContent).toBe('Registrar abono');
    expect(dialog.querySelector(`#${dialog.getAttribute('aria-describedby')}`)?.textContent).toBe(
      'Reserva RSV-00006',
    );
    expect(document.activeElement?.id).toBe('amount');
    expect(dialog.querySelector('.drawer-foot button')?.textContent).toBe('Registrar abono');
  });

  it('asks the parent to close on Escape and closes when `open` turns false', () => {
    const { fixture, host, dialog } = render();
    host.open.set(true);
    fixture.detectChanges();

    const escape = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(escape);
    fixture.detectChanges();

    expect(escape.defaultPrevented).toBe(true);
    expect(host.closes).toBe(1);
    expect(dialog.open).toBe(false);
  });

  it('cannot be closed while the action runs', () => {
    const { fixture, host, dialog } = render();
    host.open.set(true);
    host.busy.set(true);
    fixture.detectChanges();

    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    dialog.querySelector<HTMLButtonElement>('.drawer-close')?.click();
    fixture.detectChanges();

    expect(host.closes).toBe(0);
    expect(dialog.open).toBe(true);
  });

  it('closes from its close button and from a click on the backdrop', () => {
    const { fixture, host, dialog } = render();
    host.open.set(true);
    fixture.detectChanges();
    dialog.querySelector<HTMLButtonElement>('.drawer-close')?.click();
    fixture.detectChanges();
    expect(host.closes).toBe(1);

    host.open.set(true);
    fixture.detectChanges();
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(host.closes).toBe(2);
  });
});
