import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class FileService {
  private readonly api = inject(ApiService);

  /** A plain link cannot carry the login token, so fetch the file and then save it. */
  download(id: string, filename: string): Observable<Blob> {
    return this.api.file(id).pipe(
      tap((blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      })
    );
  }
}
