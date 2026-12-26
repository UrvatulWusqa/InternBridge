import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Application, Internship, Offer, RecruiterDetails, StudentDetails, Supervisor, Vacancy } from './models';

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
  requestSelfArranged(body: unknown): Observable<Internship> { return this.api.post('/internships/self-arranged', body); }
  reviewPlacement(id: string, body: unknown): Observable<Internship> { return this.api.post(`/internships/${id}/review`, body); }
  assignSupervisor(id: string, facultySupervisor: string): Observable<Internship> {
    return this.api.patch(`/internships/${id}/supervisor`, { facultySupervisor });
  }
  saveOfficeChecks(id: string, body: unknown): Observable<Internship> { return this.api.patch(`/internships/${id}/office-checks`, body); }
  acceptAgreement(id: string, notEnrolled: boolean): Observable<Internship> {
    return this.api.post(`/internships/${id}/agreement/accept`, { notEnrolled });
  }
  setInternshipStatus(id: string, status: string, comment: string): Observable<Internship> {
    return this.api.patch(`/internships/${id}/status`, { status, comment });
  }
  supervisors(): Observable<Supervisor[]> { return this.api.get('/faculty'); }
}
