import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Company, CompanyStatus, RequestItem } from './models';

@Injectable({ providedIn: 'root' })
export class CompanyService {
  private readonly api = inject(ApiService);

  list(status?: CompanyStatus): Observable<Company[]> {
    return this.api.get('/companies', status ? { status } : {});
  }

  get(id: string): Observable<Company> {
    return this.api.get(`/companies/${id}`);
  }

  update(id: string, body: FormData): Observable<Company> {
    return this.api.put(`/companies/${id}`, body);
  }

  reply(id: string, body: FormData): Observable<Company> {
    return this.api.post(`/companies/${id}/reply`, body);
  }

  review(id: string, body: { status: CompanyStatus; comment: string; items?: Pick<RequestItem, 'key' | 'detail' | 'note'>[]; checks?: string[]; confirmPermanent?: boolean }): Observable<Company> {
    return this.api.post(`/companies/${id}/review`, body);
  }
}
