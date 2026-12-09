import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { API } from './config';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private _token = signal<string | null>(sessionStorage.getItem('token'));
  readonly loggedIn = computed(() => !!this._token());
  token() { return this._token(); }
  login(email: string, password: string) {
    return this.http.post<{ token: string }>(`${API}/auth/login`, { email, password })
      .pipe(tap(r => { sessionStorage.setItem('token', r.token); this._token.set(r.token); }));
  }
  logout() { sessionStorage.removeItem('token'); this._token.set(null); this.router.navigate(['/admin/login']); }
}
