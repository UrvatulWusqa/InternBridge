import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ImportResult, Invitation, SentEmail, StudentPage } from './models';

@Injectable({ providedIn: 'root' })
export class OfficerService {
  private readonly api = inject(ApiService);

  students(search: string, page: number): Observable<StudentPage> {
    return this.api.get('/eligible-students', { search, page });
  }

  importStudents(file: File): Observable<ImportResult> {
    const body = new FormData();
    body.append('file', file);
    return this.api.post('/eligible-students/import', body);
  }

  invitations(): Observable<Invitation[]> {
    return this.api.get('/invitations');
  }

  invite(body: { name: string; email: string }): Observable<SentEmail> {
    return this.api.post('/invitations', body);
  }
}
