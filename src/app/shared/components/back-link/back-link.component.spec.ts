import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { BackLinkComponent } from './back-link.component';
import { ListReturnMemory } from './list-return-memory';

@Component({ template: '' })
class BlankComponent {}

describe('BackLinkComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'sales/reservations', component: BlankComponent },
          { path: 'sales/reservations/:id', component: BlankComponent },
        ]),
      ],
    });
  });

  function render(): HTMLAnchorElement {
    const fixture = TestBed.createComponent(BackLinkComponent);
    fixture.componentRef.setInput('to', '/sales/reservations');
    fixture.componentRef.setInput('label', 'Volver a reservas');
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
  }

  it('links to the parent list when the screen was opened directly', () => {
    TestBed.inject(ListReturnMemory);
    const link = render();
    expect(link.getAttribute('href')).toBe('/sales/reservations');
    expect(link.textContent?.trim()).toBe('Volver a reservas');
  });

  it('restores the filters the list was last shown with', async () => {
    TestBed.inject(ListReturnMemory);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/sales/reservations?status=confirmed&page=2');
    await router.navigateByUrl('/sales/reservations/abc');
    const link = render();
    expect(link.getAttribute('href')).toBe('/sales/reservations?status=confirmed&page=2');
  });
});
