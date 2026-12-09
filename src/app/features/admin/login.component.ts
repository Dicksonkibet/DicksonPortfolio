import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login', standalone: true, imports: [FormsModule],
  template: `<div class="center"><form class="card form login" (ngSubmit)="go()" #f="ngForm">
    <h3>Admin sign in</h3>
    <input name="email" type="email" [(ngModel)]="email" placeholder="Email" required autocomplete="username">
    <input name="password" type="password" [(ngModel)]="password" placeholder="Password" required autocomplete="current-password">
    <button class="btn" [disabled]="f.invalid || busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
    @if (error()) { <p class="err">{{ error() }}</p> }</form></div>`,
})
export class LoginComponent {
  private auth = inject(AuthService); private router = inject(Router);
  email = ''; password = ''; busy = signal(false); error = signal('');
  go() {
    this.busy.set(true); this.error.set('');
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/admin']),
      error: () => { this.error.set('Invalid credentials or API unreachable.'); this.busy.set(false); } });
  }
}
