import { TestBed } from '@angular/core/testing';
import { ToastHostComponent } from './toast-host.component';
import { TOAST_DURATION_MS, TOAST_MAX_VISIBLE, ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(ToastService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('closes success messages on its own', () => {
    service.success('Abono registrado.');
    expect(service.toasts().map((toast) => toast.message)).toEqual(['Abono registrado.']);
    vi.advanceTimersByTime(TOAST_DURATION_MS - 1);
    expect(service.toasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(service.toasts()).toHaveLength(0);
  });

  it('keeps errors until they are closed', () => {
    const id = service.error('No se pudo abrir el comprobante.');
    vi.advanceTimersByTime(TOAST_DURATION_MS * 5);
    expect(service.toasts()).toHaveLength(1);
    service.dismiss(id);
    expect(service.toasts()).toHaveLength(0);
  });

  it('closes a toast early on request and cancels its timer', () => {
    const id = service.info('Copiado.');
    service.dismiss(id);
    expect(service.toasts()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never stacks more than the visible maximum', () => {
    for (let index = 0; index < TOAST_MAX_VISIBLE + 2; index++) {
      service.success(`Mensaje ${index}`);
    }
    expect(service.toasts()).toHaveLength(TOAST_MAX_VISIBLE);
    expect(service.toasts()[0].message).toBe('Mensaje 2');
    expect(vi.getTimerCount()).toBe(TOAST_MAX_VISIBLE);
  });
});

describe('ToastHostComponent', () => {
  it('renders toasts in a polite live region with a close button each', () => {
    const fixture = TestBed.createComponent(ToastHostComponent);
    const service = TestBed.inject(ToastService);
    fixture.detectChanges();
    const region = (fixture.nativeElement as HTMLElement).querySelector('.toast-region');
    expect(region?.getAttribute('aria-live')).toBe('polite');
    expect(region?.children).toHaveLength(0);

    service.show('Enlace copiado.', { duration: 0 });
    fixture.detectChanges();
    expect(region?.textContent).toContain('Enlace copiado.');

    const close = region?.querySelector<HTMLButtonElement>('button[aria-label="Cerrar aviso"]');
    close?.click();
    fixture.detectChanges();
    expect(service.toasts()).toHaveLength(0);
    expect(region?.textContent?.trim()).toBe('');
  });
});
