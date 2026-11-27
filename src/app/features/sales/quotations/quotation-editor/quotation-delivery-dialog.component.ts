import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { whatsappShareUrl } from '../../../../core/quotations/quotation-delivery';

type Delivered = 'link' | 'message' | 'whatsapp';

/**
 * Delivery right after issuing (audit B-20, H-23). The public link is shown only once — the
 * server keeps just its hash — so this dialog stays open until the person closes it, offers
 * the three ways to keep it (copy the link, copy the WhatsApp message, open WhatsApp with the
 * message ready) and says plainly when nothing was copied yet. Nothing is sent automatically:
 * WhatsApp opens with the text and the person chooses the chat and presses send.
 */
@Component({
  selector: 'app-quotation-delivery-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="delivery"
      aria-labelledby="delivery-title"
      aria-describedby="delivery-intro"
      (close)="onNativeClose()"
    >
      <h2 id="delivery-title">Cotización {{ reference() }} emitida</h2>
      <p id="delivery-intro" class="intro">
        Por seguridad, el enlace de la propuesta solo se muestra ahora. Envíalo al cliente o
        guárdalo antes de cerrar.
      </p>

      <label for="delivery-link">Enlace de la propuesta</label>
      <div class="link-row">
        <input
          id="delivery-link"
          type="text"
          readonly
          [value]="link()"
          (focus)="selectAll($event)"
        />
        <button type="button" (click)="copy('link')">Copiar enlace</button>
      </div>

      <div class="share">
        <button type="button" (click)="copy('message')">Copiar mensaje de WhatsApp</button>
        <a
          class="button-link"
          [href]="whatsappUrl()"
          target="_blank"
          rel="noopener noreferrer"
          (click)="mark('whatsapp')"
        >
          Abrir WhatsApp
        </a>
      </div>
      <p class="hint">«Abrir WhatsApp» prepara el mensaje; tú eliges el chat y lo envías.</p>

      <p class="status" role="status">{{ status() }}</p>

      <div class="dialog-actions">
        <button type="button" [class.primary]="delivered().size > 0" (click)="close()">
          {{ delivered().size > 0 ? 'Listo' : 'Cerrar sin copiar' }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    .delivery {
      width: min(36rem, calc(100vw - 2rem));
      padding: 1.25rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      color: var(--color-text);
    }
    .delivery::backdrop {
      background: rgb(15 23 42 / 45%);
    }
    .delivery[open] {
      display: grid;
      gap: 0.6rem;
      animation: dialog-in var(--motion-base) var(--ease-standard);
    }
    @keyframes dialog-in {
      from {
        opacity: 0;
        transform: translateY(0.5rem) scale(0.98);
      }
    }
    h2 {
      margin: 0;
      font-size: 1.1rem;
    }
    p {
      margin: 0;
    }
    .intro {
      color: var(--color-text-muted);
    }
    label {
      margin-top: 0.4rem;
      font-weight: 600;
    }
    .link-row,
    .share {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .link-row input {
      flex: 1 1 16rem;
      min-width: 0;
      margin: 0;
    }
    .status {
      min-height: 1.4em;
      color: var(--color-success);
      font-weight: 600;
    }
    .status:empty {
      min-height: 0;
    }
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 0.5rem;
    }
  `,
})
export class QuotationDeliveryDialogComponent {
  readonly open = input(false);
  readonly reference = input<string | null>(null);
  readonly link = input.required<string>();
  /** Full WhatsApp text (server body + `Detalle:` link). */
  readonly message = input.required<string>();

  readonly closed = output<void>();

  protected readonly delivered = signal<ReadonlySet<Delivered>>(new Set());
  protected readonly status = signal('');
  protected readonly whatsappUrl = computed(() => whatsappShareUrl(this.message()));
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.open() && !element.open) {
        this.delivered.set(new Set());
        this.status.set('');
        element.showModal();
      } else if (!this.open() && element.open) {
        element.close();
      }
    });
  }

  protected async copy(what: 'link' | 'message'): Promise<void> {
    try {
      await navigator.clipboard.writeText(what === 'link' ? this.link() : this.message());
      this.mark(what);
      this.status.set(
        what === 'link' ? 'Enlace copiado al portapapeles.' : 'Mensaje copiado al portapapeles.',
      );
    } catch {
      this.status.set('No se pudo copiar. Selecciona el enlace y cópialo a mano.');
    }
  }

  protected mark(what: Delivered): void {
    this.delivered.update((current) => new Set([...current, what]));
    if (what === 'whatsapp') {
      this.status.set('WhatsApp se abrió en otra pestaña con el mensaje listo.');
    }
  }

  protected selectAll(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected onNativeClose(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }
}
