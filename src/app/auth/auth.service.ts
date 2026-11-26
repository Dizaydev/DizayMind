import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { catchError, finalize, map, Observable, of, shareReplay, tap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api.config';

export interface AuthUser {
  id: string;
  email: string;
  nombre: string;
  role: 'customer' | 'admin';
  createdAt: string;
}

interface AuthResponse {
  user: AuthUser;
}

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface RegisterData extends AuthCredentials {
  nombre: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly user = signal<AuthUser | null>(null);
  readonly initialized = signal(false);
  private sessionVersion = 0;
  private sessionRequest?: Observable<AuthUser | null>;

  constructor() {
    // En SSR no hay cookie del navegador que consultar; la sesión se carga al hidratar en cliente.
    if (this.isBrowser) this.loadSession().subscribe();
  }

  loadSession(): Observable<AuthUser | null> {
    if (!this.isBrowser) {
      this.initialized.set(true);
      return of(null);
    }

    if (this.sessionRequest) return this.sessionRequest;

    const requestVersion = ++this.sessionVersion;
    let request!: Observable<AuthUser | null>;
    request = this.http
      .get<AuthResponse>(`${this.base}/auth/me`, { withCredentials: true })
      .pipe(
        map((response) => response.user),
        catchError(() => of(null)),
        tap((user) => {
          if (requestVersion === this.sessionVersion) this.user.set(user);
        }),
        finalize(() => {
          if (requestVersion === this.sessionVersion) this.initialized.set(true);
          if (this.sessionRequest === request) this.sessionRequest = undefined;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    this.sessionRequest = request;
    return request;
  }

  login(credentials: AuthCredentials): Observable<AuthUser> {
    if (!this.isBrowser) return throwError(() => new Error('El inicio de sesión requiere un navegador'));

    return this.http
      .post<AuthResponse>(`${this.base}/auth/login`, credentials, { withCredentials: true })
      .pipe(
        map((response) => response.user),
        tap((user) => {
          this.sessionVersion++;
          this.sessionRequest = undefined;
          this.user.set(user);
          this.initialized.set(true);
        }),
      );
  }

  register(data: RegisterData): Observable<AuthUser> {
    if (!this.isBrowser) return throwError(() => new Error('El registro requiere un navegador'));

    return this.http
      .post<AuthResponse>(`${this.base}/auth/register`, data, { withCredentials: true })
      .pipe(
        map((response) => response.user),
        tap((user) => {
          this.sessionVersion++;
          this.sessionRequest = undefined;
          this.user.set(user);
          this.initialized.set(true);
        }),
      );
  }

  logout(): Observable<void> {
    const requestVersion = ++this.sessionVersion;
    this.sessionRequest = undefined;
    if (!this.isBrowser) {
      this.user.set(null);
      return of(void 0);
    }

    return this.http
      .post<void>(`${this.base}/auth/logout`, {}, { withCredentials: true })
      .pipe(tap(() => {
        if (requestVersion === this.sessionVersion) this.user.set(null);
      }));
  }
}
