import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { API } from './config';
import { AuthUser, LoginResponse } from './models';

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

  private accept = tap((r: LoginResponse) => {
    sessionStorage.setItem('token', r.token); sessionStorage.setItem('user', JSON.stringify(r.user));
    this._token.set(r.token); this.user.set(r.user);
  });
  login(email: string, password: string) { return this.http.post<LoginResponse>(`${API}/auth/login`, { email, password }).pipe(this.accept); }
  register(body: { name: string; username: string; email: string; password: string }) { return this.http.post<LoginResponse>(`${API}/auth/register`, body).pipe(this.accept); }
  logout() { sessionStorage.removeItem('token'); sessionStorage.removeItem('user'); this._token.set(null); this.user.set(null); this.router.navigate(['/login']); }
}
