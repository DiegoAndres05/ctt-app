import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  signal,
  viewChild,
} from '@angular/core';

let nextId = 0;

const ITEM_SELECTOR = 'a[href], button:not(:disabled)';

/**
 * «Más acciones»: secondary actions of a detail page behind one button (audit §8.3, Menu).
 *
 * A disclosure built on the Popover API (`popover="auto"`): the browser handles light dismiss
 * (click outside, Escape) and exposes the expanded state of the button. Items are plain
 * `<button class="menu-item">` / `<a class="menu-item">` projected by the page, so each keeps
 * its own handler and conditions; destructive items add `.danger`. Arrow keys move between
 * items, and choosing one closes the menu.
 */
@Component({
  selector: 'app-action-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      #trigger
      type="button"
      class="menu-trigger"
      [attr.popovertarget]="panelId"
      [attr.aria-controls]="panelId"
      [attr.aria-expanded]="expanded()"
    >
      {{ label() }}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
    <div
      #panel
      class="menu-panel"
      popover="auto"
      [id]="panelId"
      [attr.aria-label]="label()"
      (toggle)="onToggle($event)"
    >
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .menu-trigger svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
      transition: transform var(--motion-fast) var(--ease-standard);
    }
    .menu-trigger[aria-expanded='true'] svg {
      transform: rotate(180deg);
    }
    .menu-panel {
      position: fixed;
      inset: auto;
      min-width: 14rem;
      max-width: min(20rem, calc(100vw - 2rem));
      margin: 0;
      padding: 0.35rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      box-shadow: 0 10px 28px rgb(15 23 42 / 16%);
    }
    .menu-panel:popover-open {
      display: grid;
      gap: 0.1rem;
      animation: menu-in var(--motion-fast) var(--ease-standard);
    }
    @keyframes menu-in {
      from {
        opacity: 0;
        transform: translateY(-0.25rem);
      }
    }
  `,
})
export class ActionMenuComponent {
  readonly label = input('Más acciones');

  constructor() {
    // The panel is a container, not a control: item clicks and arrow keys bubble up to it.
    effect((onCleanup) => {
      const panel = this.panel().nativeElement;
      const click = (event: MouseEvent): void => this.onPanelClick(event);
      const keydown = (event: KeyboardEvent): void => this.onKeydown(event);
      panel.addEventListener('click', click);
      panel.addEventListener('keydown', keydown);
      onCleanup(() => {
        panel.removeEventListener('click', click);
        panel.removeEventListener('keydown', keydown);
      });
    });
  }

  protected readonly panelId = `action-menu-${nextId++}`;
  protected readonly expanded = signal(false);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  protected onToggle(event: Event): void {
    const open = (event as ToggleEvent).newState === 'open';
    this.expanded.set(open);
    if (open) {
      this.place();
      this.items()[0]?.focus();
    } else if (this.panel().nativeElement.contains(document.activeElement)) {
      this.trigger().nativeElement.focus();
    }
  }

  /** Choosing an item runs its own handler and closes the menu. */
  private onPanelClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest(ITEM_SELECTOR)) {
      this.close();
    }
  }

  private onKeydown(event: KeyboardEvent): void {
    const items = this.items();
    if (items.length === 0) {
      return;
    }
    const index = items.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (event.key === 'ArrowDown') {
      next = (index + 1) % items.length;
    } else if (event.key === 'ArrowUp') {
      next = (index - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = items.length - 1;
    }
    if (next !== null) {
      event.preventDefault();
      items[next].focus();
    }
  }

  private close(): void {
    const panel = this.panel().nativeElement;
    if (typeof panel.hidePopover === 'function' && panel.matches(':popover-open')) {
      panel.hidePopover();
    }
  }

  private items(): HTMLElement[] {
    return Array.from(this.panel().nativeElement.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
  }

  /** Right-aligned under the button; flips above it when there is no room below. */
  private place(): void {
    const panel = this.panel().nativeElement;
    const anchor = this.trigger().nativeElement.getBoundingClientRect();
    const gutter = 8;
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    const left = Math.min(
      Math.max(gutter, anchor.right - width),
      window.innerWidth - width - gutter,
    );
    const below = anchor.bottom + 4;
    const top =
      below + height > window.innerHeight - gutter && anchor.top - height - 4 > gutter
        ? anchor.top - height - 4
        : below;
    panel.style.left = `${Math.max(gutter, left)}px`;
    panel.style.top = `${top}px`;
  }
}
