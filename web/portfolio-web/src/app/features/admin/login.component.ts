import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ThemeService } from '../../core/theme.service';
import { IconComponent } from '../../shared/icon.component';
import { errCode, errMsg } from '../../core/models';
import { ApiService } from '../../core/api.service';
import { SeoService } from '../../core/seo.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-login', standalone: true, imports: [FormsModule, RouterLink, IconComponent],
  template: `
  <div class="auth">
    <section class="auth-art">
      <div class="brand" style="position:relative;z-index:1"><span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></div>
      <div style="position:relative;z-index:1">
        <span class="eyebrow">Your workspace</span>
        <h1>Your portfolio, <span class="gradient-text">your link</span>.</h1>
        <p>Update your projects, experience and skills, and read messages from visitors — all in one place.</p>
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
        <label>Email<input name="email" type="email" [(ngModel)]="email" placeholder="you@example.com" required autocomplete="username"></label>
        <label>Password
          <span class="pw">
            <input name="password" [type]="show() ? 'text' : 'password'" [(ngModel)]="password" placeholder="••••••••" required autocomplete="current-password">
            <button type="button" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'"><app-icon [name]="show() ? 'eyeoff' : 'eye'" /></button>
          </span>
        </label>
        <button class="btn" [disabled]="f.invalid || busy()">{{ busy() ? 'Signing in…' : 'Sign in' }} @if (!busy()) { <app-icon name="arrow" /> }</button>
        @if (error()) { <p class="err">{{ error() }}</p> }
        @if (support()) { <p class="muted" style="margin:0;text-align:center;font-size:.85rem">Need help? <a class="link" [href]="'mailto:' + support()">{{ support() }}</a></p> }
        @if (unverified()) { <a class="link" style="text-align:center" [routerLink]="['/check-email']" [queryParams]="{ email: email }">Resend the confirmation email</a> }
        <a class="link" style="text-align:center" routerLink="/forgot-password">Forgot your password?</a>
        <p class="muted" style="margin:0;text-align:center">New here? <a routerLink="/register" class="link">Create your portfolio</a></p>
      </form>
    </section>
  </div>`,
})
export class LoginComponent {
  private auth = inject(AuthService); private router = inject(Router); private notify = inject(ToastService);
  theme = inject(ThemeService);
  support = signal(''); unverified = signal(false);
  constructor() { inject(SeoService).private(); inject(ApiService).site().subscribe({ next: s => this.support.set(s.supportEmail), error: () => {} }); }
  email = ''; password = ''; busy = signal(false); error = signal(''); show = signal(false);
  go() {
    this.busy.set(true); this.error.set(''); this.unverified.set(false);
    this.auth.login(this.email, this.password).subscribe({
      next: r => { this.notify.success('Welcome back', r.user.username); this.router.navigate(['/admin']); },
      error: e => { this.unverified.set(errCode(e) === 'email_not_verified'); this.error.set(errMsg(e, 'Could not sign in.')); this.busy.set(false); } });
  }
}
