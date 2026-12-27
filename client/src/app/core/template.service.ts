import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api.service';
import { saveAs } from './file.service';
import { Template } from './models';

/** The blank Word forms of the university. */
@Injectable({ providedIn: 'root' })
export class TemplateService {
  private readonly api = inject(ApiService);

  list(): Observable<Template[]> { return this.api.get('/templates'); }
  save(key: string, file: File): Observable<Template[]> {
    const body = new FormData();
    body.append('file', file);
    return this.api.post(`/templates/${key}`, body);
  }
  download(template: Template): Observable<Blob> {
    return this.api.file(template.file!).pipe(tap((blob) => {
      const url = URL.createObjectURL(blob);
      saveAs(url, template.name!);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }));
  }
}
