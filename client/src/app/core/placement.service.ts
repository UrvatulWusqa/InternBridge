import { Injectable, inject } from '@angular/core';
import { Observable, of, switchMap } from 'rxjs';
import { ApiService } from './api.service';
import { Application, Internship, Offer, RecruiterDetails, StudentDetails, Supervisor, Vacancy, FormKey } from './models';

/** Profiles, vacancies, applications and placements. */
@Injectable({ providedIn: 'root' })
export class PlacementService {
  private readonly api = inject(ApiService);

  profile(): Observable<StudentDetails> { return this.api.get('/profile'); }
  saveProfile(body: unknown): Observable<StudentDetails> { return this.api.put('/profile', body); }
  saveRecruiter(body: RecruiterDetails): Observable<RecruiterDetails> { return this.api.put('/profile', body); }
  uploadCv(file: File): Observable<StudentDetails> {
    const body = new FormData();
    body.append('cv', file);
    return this.api.post('/profile/cv', body);
  }

  vacancies(filters: Record<string, string> = {}): Observable<Vacancy[]> { return this.api.get('/vacancies', filters); }
  vacancy(id: string): Observable<Vacancy> { return this.api.get(`/vacancies/${id}`); }
  saveVacancy(id: string | undefined, body: unknown): Observable<Vacancy> {
    return id ? this.api.put(`/vacancies/${id}`, body) : this.api.post('/vacancies', body);
  }
  deleteVacancy(id: string): Observable<unknown> { return this.api.delete(`/vacancies/${id}`); }

  applications(vacancy = ''): Observable<Application[]> { return this.api.get('/applications', vacancy ? { vacancy } : {}); }
  application(id: string): Observable<Application> { return this.api.get(`/applications/${id}`); }
  apply(vacancy: string): Observable<Application> { return this.api.post('/applications', { vacancy }); }
  setApplicationStatus(id: string, body: { status: string; offer?: Offer; confirmExtraOffer?: boolean }): Observable<Application> {
    return this.api.patch(`/applications/${id}/status`, body);
  }

  internships(): Observable<Internship[]> { return this.api.get('/internships'); }
  internship(id: string): Observable<Internship> { return this.api.get(`/internships/${id}`); }
  /** The student's newest internship with everything they wrote, or null. */
  myInternship(): Observable<Internship | null> {
    return this.internships().pipe(switchMap(([newest]) => (newest ? this.internship(newest.id) : of(null))));
  }

  /** Progress reports only. */
  saveProgress(id: string, body: unknown): Observable<Internship> { return this.api.post(`/internships/${id}/documents`, body); }
  /** `type` is a document such as "proposal", or the form "agreement" or "registration". */
  uploadDocument(id: string, type: string, file: File): Observable<Internship> {
    const body = new FormData();
    body.append('file', file);
    return this.api.post(`/internships/${id}/uploads/${type}`, body);
  }
  /** A log that already exists is replaced. */
  uploadLog(id: string, log: string | undefined, week: number, file: File): Observable<Internship> {
    const body = new FormData();
    body.append('week', String(week)); // Before the file, so that the server reads it first.
    body.append('file', file);
    return log ? this.api.put(`/logs/${log}`, body) : this.api.post(`/internships/${id}/logs`, body);
  }
  reviewWork(kind: 'logs' | 'documents', id: string, decision: string, comment: string): Observable<Internship> {
    return this.api.post(`/${kind}/${id}/review`, { decision, comment });
  }
  setCounts(kind: 'logs' | 'documents', id: string, counts: boolean): Observable<Internship> {
    return this.api.patch(`/${kind}/${id}/counts`, { counts });
  }
  saveEvaluation(id: string, body: unknown): Observable<Internship> { return this.api.post(`/internships/${id}/evaluations`, body); }
  remindCompany(id: string): Observable<Internship> { return this.api.post(`/internships/${id}/reminder`, {}); }

  requestSelfArranged(body: unknown): Observable<Internship> { return this.api.post('/internships/self-arranged', body); }
  reviewPlacement(id: string, body: unknown): Observable<Internship> { return this.api.post(`/internships/${id}/review`, body); }
  assignSupervisor(id: string, facultySupervisor: string): Observable<Internship> {
    return this.api.patch(`/internships/${id}/supervisor`, { facultySupervisor });
  }
  /** `file` is the PDF that the officer read, so a newer one is never approved by mistake. */
  reviewForm(id: string, type: FormKey, file: string, decision: 'Approved' | 'Disapproved', comment = ''): Observable<Internship> {
    return this.api.post(`/internships/${id}/forms/${type}/review`, { file, decision, comment });
  }
  setInternshipStatus(id: string, status: string, comment: string): Observable<Internship> {
    return this.api.patch(`/internships/${id}/status`, { status, comment });
  }
  /** The best suggestions for this internship first. */
  supervisors(internship: string): Observable<Supervisor[]> { return this.api.get('/faculty', { internship }); }
}
