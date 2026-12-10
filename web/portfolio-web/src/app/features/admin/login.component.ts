import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ThemeService } from '../../core/theme.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-login', standalone: true, imports: [FormsModule, RouterLink, IconComponent],
  template: `
  <div class="auth">
    <section class="auth-art">
      <div class="brand" style="position:relative;z-index:1"><span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span> Admin</span></div>
      <div style="position:relative;z-index:1">
        <span class="eyebrow">Secure workspace</span>
        <h1>Manage your portfolio with <span class="gradient-text">confidence</span>.</h1>
        <p>Update projects, experience and skills, and read messages from visitors — all in one place.</p>
      </div>
      <div class="auth-points">
        <div><span class="ico"><app-icon name="shield" /></span>Protected with token-based authentication</div>
        <div><span class="ico"><app-icon name="bolt" /></span>Changes go live instantly on your site</div>
        <div><span class="ico"><app-icon name="mail" /></span>Visitor messages delivered to your inbox</div>
      </div>
    </section>

    <section class="auth-form">
      <form class="auth-card form rise" (ngSubmit)="go()" #f="ngForm">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <a routerLink="/" class="link"><app-icon name="home" /> Back to site</a>
          <button type="button" class="icon-btn" (click)="theme.toggle()" aria-label="Toggle theme"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
        </div>
        <div style="margin:1.4rem 0 .4rem"><h2>Welcome back</h2><p class="muted" style="margin:.4rem 0 0">Sign in to continue to your dashboard.</p></div>
        <label>Email<input name="email" type="email" [(ngModel)]="email" placeholder="admin@example.com" required autocomplete="username"></label>
        <label>Password
          <span class="pw">
            <input name="password" [type]="show() ? 'text' : 'password'" [(ngModel)]="password" placeholder="••••••••" required autocomplete="current-password">
            <button type="button" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'"><app-icon [name]="show() ? 'eyeoff' : 'eye'" /></button>
          </span>
        </label>
        <button class="btn" [disabled]="f.invalid || busy()">{{ busy() ? 'Signing in…' : 'Sign in' }} @if (!busy()) { <app-icon name="arrow" /> }</button>
        @if (error()) { <p class="err">{{ error() }}</p> }
      </form>
    </section>
  </div>`,
})
export class LoginComponent {
  private auth = inject(AuthService); private router = inject(Router);
  theme = inject(ThemeService);
  email = ''; password = ''; busy = signal(false); error = signal(''); show = signal(false);
  go() {
    this.busy.set(true); this.error.set('');
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/admin']),
      error: () => { this.error.set('Invalid credentials or API unreachable.'); this.busy.set(false); } });
  }
}
