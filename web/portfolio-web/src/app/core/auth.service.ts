import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { API } from './config';
import { AuthUser, LoginResponse, RegisterResult } from './models';

function stored(): AuthUser | null { try { return JSON.parse(sessionStorage.getItem('user') ?? 'null'); } catch { return null; } }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private _token = signal<string | null>(sessionStorage.getItem('token'));
  readonly user = signal<AuthUser | null>(stored());
  readonly loggedIn = computed(() => !!this._token());
  /** UI convenience only - the API re-checks the role from the database on every request. */
  readonly isSuperAdmin = computed(() => this.user()?.role === 'superadmin');
  token() { return this._token(); }

  private start(r: LoginResponse) {
    sessionStorage.setItem('token', r.token); sessionStorage.setItem('user', JSON.stringify(r.user));
    this._token.set(r.token); this.user.set(r.user);
  }
  private accept = tap((r: LoginResponse) => this.start(r));
  login(email: string, password: string) { return this.http.post<LoginResponse>(`${API}/auth/login`, { email, password }).pipe(this.accept); }
  /** Returns {requiresVerification:true} when we emailed a link; otherwise the user is signed in straight away. */
  register(body: { name: string; username: string; email: string; password: string }) {
    return this.http.post<RegisterResult>(`${API}/auth/register`, body).pipe(tap(r => { if (r.login) this.start(r.login); }));
  }
  verifyEmail(token: string) { return this.http.post<LoginResponse>(`${API}/auth/verify-email`, { token }).pipe(this.accept); }
  resendVerification(email: string) { return this.http.post<void>(`${API}/auth/resend-verification`, { email }); }
  forgotPassword(email: string) { return this.http.post<void>(`${API}/auth/forgot-password`, { email }); }
  resetPassword(token: string, newPassword: string) { return this.http.post<void>(`${API}/auth/reset-password`, { token, newPassword }); }
  logout() { sessionStorage.removeItem('token'); sessionStorage.removeItem('user'); this._token.set(null); this.user.set(null); this.router.navigate(['/login']); }
}
