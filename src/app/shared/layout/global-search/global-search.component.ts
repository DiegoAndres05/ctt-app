import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  SEARCH_KIND_LABELS,
  classifySearchQuery,
  searchResultRoute,
  type SearchResult,
} from '../../../core/search/global-search';
import { GlobalSearchService } from '../../../core/search/global-search.service';
import { StatusBadgeComponent } from '../../components/status-badge/status-badge.component';
import type { StatusDomain } from '../../components/status-badge/status-badge.model';

const DEBOUNCE_MS = 250;

const STATUS_DOMAINS: Readonly<Partial<Record<SearchResult['kind'], StatusDomain>>> = {
  request: 'request',
  'pre-reservation': 'pre-reservation',
  quotation: 'quotation',
  reservation: 'reservation',
};

type Phase = 'idle' | 'loading' | 'ready' | 'failed';

/** True when a keystroke belongs to a field the person is typing in. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/**
 * Search by reference (SOL-, PRE-, COT-, RSV-) or customer name in the top bar (B-33).
 * ARIA 1.2 combobox with a listbox popup; «/» or Ctrl/⌘+K focus it from anywhere.
 */
@Component({
  selector: 'app-global-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatusBadgeComponent],
  host: {
    '(document:keydown)': 'onDocumentKey($event)',
    '(focusout)': 'onFocusOut($event)',
    // Options stay out of the tab order (focus remains on the input, ARIA 1.2 combobox), so
    // pointer input is handled here by delegation instead of on each option.
    '(mousedown)': 'onPointerDown($event)',
    '(click)': 'onPointerClick($event)',
    '(mousemove)': 'onPointerMove($event)',
  },
  styleUrl: './global-search.component.scss',
  template: `
    <div class="search" role="search">
      <label class="visually-hidden" for="global-search-input">
        Buscar por referencia o cliente
      </label>
      <svg class="glass" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.5 4.5" />
      </svg>
      <input
        #field
        id="global-search-input"
        type="search"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        placeholder="Buscar referencia o cliente"
        aria-autocomplete="list"
        aria-controls="global-search-listbox"
        aria-describedby="global-search-hint"
        [attr.aria-expanded]="open()"
        [attr.aria-activedescendant]="activeId()"
        [value]="text()"
        (input)="onInput($event)"
        (keydown)="onKey($event)"
        (focus)="onFocus()"
      />
      <kbd class="shortcut" aria-hidden="true">/</kbd>
      <span id="global-search-hint" class="visually-hidden">
        Referencias SOL, PRE, COT o RSV (por ejemplo RSV-6) o nombre del cliente. Atajo: barra o
        Control más K. Flechas para elegir, Intro para abrir.
      </span>

      <div class="popup" [hidden]="!open()">
        <ul id="global-search-listbox" role="listbox" aria-label="Resultados de búsqueda">
          @for (result of results(); track result.kind + result.id; let index = $index) {
            <li
              role="option"
              [id]="'global-search-option-' + index"
              [attr.data-index]="index"
              [attr.aria-selected]="index === active()"
              [class.active]="index === active()"
            >
              <span class="kind">{{ kindLabel(result.kind) }}</span>
              <span class="title" [class.ref]="result.kind !== 'customer'">{{ result.title }}</span>
              @if (result.status && domain(result); as statusDomain) {
                <app-status-badge [domain]="statusDomain" [status]="result.status" />
              }
              @if (result.subtitle) {
                <span class="subtitle">{{ result.subtitle }}</span>
              }
            </li>
          }
        </ul>
        @if (message(); as text) {
          <p class="message">{{ text }}</p>
        }
      </div>
      <p class="visually-hidden" aria-live="polite">{{ announcement() }}</p>
    </div>
  `,
})
export class GlobalSearchComponent {
  private readonly search = inject(GlobalSearchService);
  private readonly router = inject(Router);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  protected readonly text = signal('');
  protected readonly results = signal<SearchResult[]>([]);
  protected readonly phase = signal<Phase>('idle');
  protected readonly active = signal(-1);
  protected readonly expanded = signal(false);

  protected readonly open = computed(() => this.expanded() && this.phase() !== 'idle');
  protected readonly activeId = computed(() =>
    this.open() && this.active() >= 0 ? `global-search-option-${this.active()}` : null,
  );
  protected readonly message = computed(() => {
    switch (this.phase()) {
      case 'loading':
        return this.results().length === 0 ? 'Buscando…' : null;
      case 'failed':
        return 'No se pudo buscar. Inténtalo de nuevo.';
      case 'ready':
        return this.results().length === 0 ? 'Sin coincidencias.' : null;
      default:
        return null;
    }
  });
  protected readonly announcement = computed(() => {
    if (!this.open() || this.phase() !== 'ready') {
      return '';
    }
    const count = this.results().length;
    return count === 0
      ? 'Sin coincidencias'
      : `${count} ${count === 1 ? 'resultado' : 'resultados'}`;
  });

  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Each search gets a number; an answer that arrives after a newer one is dropped. */
  private sequence = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected kindLabel(kind: SearchResult['kind']): string {
    return SEARCH_KIND_LABELS[kind];
  }

  protected domain(result: SearchResult): StatusDomain | null {
    return STATUS_DOMAINS[result.kind] ?? null;
  }

  /** «/» outside a field, or Ctrl/⌘+K anywhere, moves focus to the search. */
  protected onDocumentKey(event: KeyboardEvent): void {
    const modK = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
    const slash = event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (modK || (slash && !isTypingTarget(event.target))) {
      event.preventDefault();
      const input = this.field().nativeElement;
      input.focus();
      input.select();
    }
  }

  protected onPointerDown(event: MouseEvent): void {
    if (this.optionIndex(event) !== null) {
      event.preventDefault();
    }
  }

  protected onPointerClick(event: MouseEvent): void {
    const index = this.optionIndex(event);
    const result = index === null ? undefined : this.results()[index];
    if (result) {
      this.choose(result);
    }
  }

  protected onPointerMove(event: MouseEvent): void {
    const index = this.optionIndex(event);
    if (index !== null && index !== this.active()) {
      this.active.set(index);
    }
  }

  private optionIndex(event: Event): number | null {
    const option = (event.target as Element | null)?.closest?.('[role="option"]');
    const raw = option?.getAttribute('data-index');
    return raw == null ? null : Number(raw);
  }

  protected onFocus(): void {
    if (this.results().length > 0 || this.phase() === 'ready') {
      this.expanded.set(true);
    }
  }

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (!next || !(event.currentTarget as HTMLElement).contains(next)) {
      this.expanded.set(false);
    }
  }

  protected onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.text.set(value);
    this.active.set(-1);
    clearTimeout(this.timer);
    const plan = classifySearchQuery(value);
    if (plan.type === 'empty') {
      this.sequence += 1;
      this.results.set([]);
      this.phase.set('idle');
      return;
    }
    this.phase.set('loading');
    this.expanded.set(true);
    this.timer = setTimeout(() => void this.run(plan), DEBOUNCE_MS);
  }

  protected onKey(event: KeyboardEvent): void {
    const count = this.results().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.expanded.set(true);
        if (count > 0) {
          this.active.set((this.active() + 1) % count);
        }
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (count > 0) {
          this.active.set(this.active() <= 0 ? count - 1 : this.active() - 1);
        }
        break;
      case 'Enter': {
        const index = this.active() >= 0 ? this.active() : count === 1 ? 0 : -1;
        if (this.open() && index >= 0) {
          event.preventDefault();
          this.choose(this.results()[index]);
        }
        break;
      }
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          event.stopPropagation();
          this.expanded.set(false);
          this.active.set(-1);
        } else if (this.text()) {
          event.preventDefault();
          this.reset();
        }
        break;
    }
  }

  protected choose(result: SearchResult): void {
    this.reset();
    this.field().nativeElement.blur();
    void this.router.navigate(searchResultRoute(result));
  }

  private reset(): void {
    clearTimeout(this.timer);
    this.sequence += 1;
    this.text.set('');
    this.results.set([]);
    this.active.set(-1);
    this.phase.set('idle');
    this.expanded.set(false);
  }

  private async run(plan: ReturnType<typeof classifySearchQuery>): Promise<void> {
    const ticket = ++this.sequence;
    try {
      const results = await this.search.search(plan);
      if (ticket !== this.sequence) {
        return;
      }
      this.results.set(results);
      this.active.set(results.length > 0 ? 0 : -1);
      this.phase.set('ready');
    } catch {
      if (ticket === this.sequence) {
        this.results.set([]);
        this.phase.set('failed');
      }
    }
  }
}
