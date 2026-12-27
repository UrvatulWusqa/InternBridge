import { Component, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiError, ApiService } from '../core/api.service';

/** Shows an uploaded PDF inside the page, in the PDF viewer of the browser. */
@Component({
  selector: 'app-pdf-preview',
  template: `
    @if (!canShow) { <p class="muted">This browser cannot show a PDF inside the page. Use the link below to open it.</p> }
    @else if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
    @else if (url()) { <iframe [src]="url()" [title]="'Preview of ' + name()"></iframe> }
    @else { <p class="muted" role="status">Loading the preview…</p> }
  `,
  styles: `
    iframe { display: block; width: 100%; height: 60vh; min-height: 380px; border: 1px solid var(--line); border-radius: 8px; background: #fff; }
    @media (max-width: 767px) { iframe { min-height: 300px; } }
  `
})
export class PdfPreview {
  private readonly api = inject(ApiService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly file = input.required<string>();
  readonly name = input.required<string>();
  /** False in most browsers on Android phones. */
  protected readonly canShow = navigator.pdfViewerEnabled !== false;
  protected readonly url = signal<SafeResourceUrl | null>(null);
  protected readonly error = signal('');

  constructor() {
    // A plain address cannot carry the login token, so the file is fetched first. It is released when another one opens.
    effect((onCleanup) => {
      if (!this.canShow) return;
      let address = '';
      this.url.set(null);
      this.error.set('');
      const request = this.api.file(this.file()).subscribe({
        next: (blob) => {
          // Always handled as a PDF, so the browser can never run it as a web page. That makes the address safe to trust.
          address = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
          this.url.set(this.sanitizer.bypassSecurityTrustResourceUrl(`${address}#navpanes=0&view=FitH`));
        },
        error: (error: ApiError) => this.error.set(error.message)
      });
      onCleanup(() => { request.unsubscribe(); if (address) URL.revokeObjectURL(address); });
    });
  }
}
