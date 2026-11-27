import { TestBed } from '@angular/core/testing';
import { StatusBadgeComponent } from './status-badge.component';

describe('StatusBadgeComponent', () => {
  function render(inputs: Record<string, unknown>): HTMLElement {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the Spanish label and the tone of a domain state', () => {
    const host = render({ domain: 'reservation', status: 'in_progress' });
    expect(host.textContent?.trim()).toBe('En ejecución');
    expect(host.classList).toContain('status-badge');
    expect(host.getAttribute('data-tone')).toBe('progress');
  });

  it('renders an explicit label and tone for derived flags', () => {
    const host = render({ label: 'Datos a revisar', tone: 'warning' });
    expect(host.textContent?.trim()).toBe('Datos a revisar');
    expect(host.getAttribute('data-tone')).toBe('warning');
  });
});
