import { TestBed } from '@angular/core/testing';
import { ConfirmService } from './confirm.service';

describe('ConfirmService', () => {
  let service: ConfirmService;

  beforeEach(() => {
    service = TestBed.inject(ConfirmService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const request = {
    title: '¿Eliminar este ajuste?',
    message: 'El total se recalcula.',
    confirmLabel: 'Eliminar ajuste',
  };

  it('falls back to the native confirm when no host is attached', async () => {
    const native = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await expect(service.ask(request)).resolves.toBe(false);
    expect(native).toHaveBeenCalledWith('¿Eliminar este ajuste?\n\nEl total se recalcula.');
  });

  it('hands the request to the host and resolves with its answer', async () => {
    const native = vi.spyOn(window, 'confirm');
    service.attachHost();
    const answer = service.ask(request);
    expect(service.pending()?.confirmLabel).toBe('Eliminar ajuste');
    service.settle(true);
    await expect(answer).resolves.toBe(true);
    expect(service.pending()).toBeNull();
    expect(native).not.toHaveBeenCalled();
  });

  it('answers «no» to an unanswered question when a new one arrives', async () => {
    service.attachHost();
    const first = service.ask(request);
    const second = service.ask({ ...request, title: 'Otra' });
    await expect(first).resolves.toBe(false);
    expect(service.pending()?.title).toBe('Otra');
    service.settle(false);
    await expect(second).resolves.toBe(false);
  });

  it('answers «no» when the host goes away', async () => {
    const detach = service.attachHost();
    const answer = service.ask(request);
    detach();
    await expect(answer).resolves.toBe(false);
  });
});
