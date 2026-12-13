import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/models';
import { SeoService } from '../../core/seo.service';
import { ToastService } from '../../core/toast.service';
import { ThemeService } from '../../core/theme.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-register', standalone: true, imports: [FormsModule, RouterLink, IconComponent],
  template: `
  <div class="auth">
    <section class="auth-art">
      <div class="brand" style="position:relative;z-index:1"><span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></div>
      <div style="position:relative;z-index:1">
        <span class="eyebrow">Free to start</span>
        <h1>Build a portfolio that <span class="gradient-text">sells you</span>.</h1>
        <p>Create an account, fill in your story, and share one clean link with employers and clients.</p>
      </div>
      <div class="auth-points">
        <div><span class="ico"><app-icon name="user" /></span>Your own page at /u/your-name</div>
        <div><span class="ico"><app-icon name="bolt" /></span>Edit projects, skills and experience any time</div>
        <div><span class="ico"><app-icon name="mail" /></span>Visitor messages land in your dashboard</div>
      </div>
    </section>
    <section class="auth-form">
      <form class="auth-card form rise" (ngSubmit)="go()" #f="ngForm">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <a routerLink="/" class="link"><app-icon name="home" /> Back to site</a>
          <button type="button" class="icon-btn" (click)="theme.toggle()" aria-label="Toggle theme"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
        </div>
        <div style="margin:1.2rem 0 .2rem"><h2>Create your account</h2><p class="muted" style="margin:.4rem 0 0">It takes less than a minute.</p></div>
        <label>Full name<input name="name" [(ngModel)]="name" required maxlength="100" autocomplete="name"></label>
        <label>Username <small>(your page: /u/{{ username || 'your-name' }})</small>
          <input name="username" [(ngModel)]="username" (ngModelChange)="username = clean($event)" required minlength="3" maxlength="30" autocomplete="username">
        </label>
        <label>Email<input name="email" type="email" [(ngModel)]="email" required autocomplete="email"></label>
        <label>Password <small>(at least 8 characters)</small>
          <span class="pw">
            <input name="password" [type]="show() ? 'text' : 'password'" [(ngModel)]="password" required minlength="8" maxlength="128" autocomplete="new-password">
            <button type="button" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'"><app-icon [name]="show() ? 'eyeoff' : 'eye'" /></button>
          </span>
        </label>
        <label>Confirm password
          <span class="pw">
            <input name="confirmPassword" [type]="showConfirm() ? 'text' : 'password'" [(ngModel)]="confirmPassword" required maxlength="128" autocomplete="new-password">
            <button type="button" (click)="showConfirm.set(!showConfirm())" [attr.aria-label]="showConfirm() ? 'Hide password' : 'Show password'"><app-icon [name]="showConfirm() ? 'eyeoff' : 'eye'" /></button>
          </span>
        </label>
        @if (confirmPassword && password !== confirmPassword) { <p class="err" style="margin:0">The two passwords do not match.</p> }
        <button class="btn" [disabled]="f.invalid || busy() || password !== confirmPassword">{{ busy() ? 'Creating…' : 'Create account' }} @if (!busy()) { <app-icon name="arrow" /> }</button>
        @if (error()) { <p class="err">{{ error() }}</p> }
        <p class="muted" style="margin:0;text-align:center">Already have an account? <a routerLink="/login" class="link">Sign in</a></p>
      </form>
    </section>
  </div>`,
})
export class RegisterComponent {
  private auth = inject(AuthService); private router = inject(Router); private notify = inject(ToastService);
  theme = inject(ThemeService);
  constructor() { inject(SeoService).set({ title: 'Create your free portfolio | DevKen Portfolio', description: 'Sign up free and build a professional portfolio page in minutes.', path: '/register' }); }
  name = ''; username = ''; email = ''; password = ''; confirmPassword = ''; busy = signal(false); error = signal(''); show = signal(false); showConfirm = signal(false);
  clean(v: string) { return (v ?? '').toLowerCase().replace(/[^a-z0-9-]/g, ''); }
  go() {
    if (this.password !== this.confirmPassword) { this.error.set('The two passwords do not match.'); return; }
    this.busy.set(true); this.error.set('');
    this.auth.register({ name: this.name, username: this.username, email: this.email, password: this.password }).subscribe({
      next: r => {
        if (r.requiresVerification) { this.router.navigate(['/check-email'], { queryParams: { email: this.email } }); return; }
        this.notify.success('Account created', 'Welcome! Let\'s set up your portfolio.'); this.router.navigate(['/admin/setup']);
      },
      error: e => { this.error.set(errMsg(e, 'Could not create the account.')); this.busy.set(false); } });
  }
}