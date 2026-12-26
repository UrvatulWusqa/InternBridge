import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

/** The error shape that every API reply uses. */
export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number, readonly fields: Record<string, string> = {}) {
    super(message);
  }
}

/** Sends requests, unwraps `{ data }` and turns every failure into an ApiError. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  get<T>(path: string, params: Record<string, string | number> = {}): Observable<T> {
    return this.unwrap(this.http.get<{ data: T }>(`/api${path}`, { params }));
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.unwrap(this.http.post<{ data: T }>(`/api${path}`, body));
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.unwrap(this.http.put<{ data: T }>(`/api${path}`, body));
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.unwrap(this.http.patch<{ data: T }>(`/api${path}`, body));
  }

  delete<T>(path: string): Observable<T> {
    return this.unwrap(this.http.delete<{ data: T }>(`/api${path}`));
  }

  file(id: string): Observable<Blob> {
    return this.http.get(`/api/files/${id}`, { responseType: 'blob' }).pipe(catchError(toApiError));
  }

  private unwrap<T>(request: Observable<{ data: T }>): Observable<T> {
    return request.pipe(map((reply) => reply.data), catchError(toApiError));
  }
}

function toApiError(response: HttpErrorResponse): Observable<never> {
  const error = response.error?.error;
  if (error?.message) return throwError(() => new ApiError(error.message, error.code, response.status, error.fields));
  const message = response.status === 0
    ? 'The server cannot be reached. Check your connection and try again.'
    : 'Something went wrong. Please try again.';
  return throwError(() => new ApiError(message, 'UNKNOWN', response.status));
}
