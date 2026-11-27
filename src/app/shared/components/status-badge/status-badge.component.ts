import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  statusBadge,
  type StatusBadgeSpec,
  type StatusDomain,
  type StatusTone,
} from './status-badge.model';

/**
 * State pill for lists and detail headers.
 *
 * Either pass a domain and its state code (`domain="reservation" [status]="row.status"`) or an
 * explicit `label` + `tone` for derived flags («Datos a revisar»). The text is always visible,
 * so the state never depends on colour alone; the dot only reinforces it. Styles live in
 * `styles.scss` («Status badges») to keep this component free of per-instance CSS.
 */
@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'status-badge',
    '[attr.data-tone]': 'spec().tone',
  },
  template: `{{ spec().label }}`,
})
export class StatusBadgeComponent {
  readonly domain = input<StatusDomain | null>(null);
  readonly status = input<string | null | undefined>(null);
  readonly label = input<string | null>(null);
  readonly tone = input<StatusTone | null>(null);

  protected readonly spec = computed<StatusBadgeSpec>(() => {
    const domain = this.domain();
    const base: StatusBadgeSpec = domain
      ? statusBadge(domain, this.status())
      : { label: this.status() ?? '—', tone: 'neutral' };
    return {
      label: this.label() ?? base.label,
      tone: this.tone() ?? base.tone,
    };
  });
}
