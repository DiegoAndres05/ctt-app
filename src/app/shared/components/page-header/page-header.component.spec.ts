import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PageHeaderComponent } from './page-header.component';

@Component({
  imports: [PageHeaderComponent],
  template: `
    <app-page-header
      eyebrow="Reserva"
      title="RSV-00006"
      backTo="/sales/reservations"
      backLabel="Volver a reservas"
    >
      <span pageBadges class="badge">Confirmada</span>
      <p pageMeta>Versión 1 · 10 dic 2026</p>
      <button pageActions class="primary" type="button">Pasar a en ejecución</button>
      <button pageActions type="button">Más acciones</button>
      <nav pageTimeline aria-label="Recorrido del caso"></nav>
    </app-page-header>
  `,
})
class HostComponent {}

@Component({
  imports: [PageHeaderComponent],
  template: `<app-page-header title="SOL-00001" />`,
})
class BareHostComponent {}

describe('PageHeaderComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('renders the reference as the only h1, with type, back link and slots', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    const headings = host.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent?.trim()).toBe('RSV-00006');
    expect(host.querySelector('.ph-eyebrow')?.textContent?.trim()).toBe('Reserva');
    expect(host.querySelector('a.back-link')?.getAttribute('href')).toBe('/sales/reservations');
    expect(host.querySelector('.title-status .badge')?.textContent).toBe('Confirmada');
    expect(host.querySelector('.ph-meta')?.textContent).toContain('Versión 1');
    expect(host.querySelector('header nav[aria-label="Recorrido del caso"]')).not.toBeNull();
  });

  it('projects the actions in order: the primary first', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const actions = (fixture.nativeElement as HTMLElement).querySelectorAll('.ph-actions > button');
    expect(Array.from(actions).map((button) => button.textContent?.trim())).toEqual([
      'Pasar a en ejecución',
      'Más acciones',
    ]);
    expect(actions[0].classList).toContain('primary');
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.ph-actions .primary'),
    ).toHaveLength(1);
  });

  it('draws no back link or eyebrow when they are not given', () => {
    const fixture = TestBed.createComponent(BareHostComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('a.back-link')).toBeNull();
    expect(host.querySelector('.ph-eyebrow')).toBeNull();
    expect(host.querySelector('h1')?.textContent?.trim()).toBe('SOL-00001');
  });
});
