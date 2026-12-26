import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class FileService {
  private readonly api = inject(ApiService);

  /** A plain link cannot carry the login token, so fetch the PDF first and then show it in a new tab. */
  open(id: string, filename: string): Observable<Blob> {
    return this.api.file(id).pipe(
      tap((blob) => {
        const url = URL.createObjectURL(blob);
        // Save the file instead if the browser blocks the new tab.
        if (!window.open(url, '_blank')) saveAs(url, filename);
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      })
    );
  }
}

export function saveAs(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
}
