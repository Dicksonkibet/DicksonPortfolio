import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/models';
import { SeoService } from '../../core/seo.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-check-email',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `<div class="auth-simple">
    <div class="auth-card form rise">
      <a routerLink="/" class="brand" style="justify-content:center"
        ><span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></a
      >
      <div class="big-ico"><app-icon name="mail" /></div>
      <h2 style="text-align:center">Check your inbox</h2>
      <p class="muted" style="text-align:center;margin:0">
        We sent a confirmation link to <b>{{ email }}</b
        >. Click it to activate your account. It works for 48 hours.
      </p>
      <button class="btn" (click)="resend()" [disabled]="wait() > 0 || busy()">
        {{ wait() > 0 ? 'Resend in ' + wait() + 's' : busy() ? 'Sending…' : 'Resend the email' }}
      </button>
      <p class="muted" style="margin:0;text-align:center;font-size:.85rem">
        Nothing after a minute? Check your spam folder, or make sure the address is right.
      </p>
      <a routerLink="/login" class="link" style="text-align:center">Back to sign in</a>
    </div>
  </div>`,
})
export class CheckEmailComponent implements OnDestroy {
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  email = inject(ActivatedRoute).snapshot.queryParamMap.get('email') ?? '';
  busy = signal(false);
  wait = signal(30); // the first email was just sent, so start with a short cooldown
  private t = setInterval(() => this.wait.update((w) => Math.max(0, w - 1)), 1000);
  constructor() {
    inject(SeoService).private();
  }
  ngOnDestroy() {
    clearInterval(this.t);
  }
  resend() {
    this.busy.set(true);
    this.auth
      .resendVerification(this.email)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => {
          this.toast.success(
            'Email sent',
            'If this address needs confirming, a new link is on its way.',
          );
          this.wait.set(60);
        },
        error: (e) =>
          this.toast.error('Could not send', errMsg(e, 'Please try again in a few minutes.')),
      });
  }
}

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [RouterLink, FormsModule, IconComponent],
  template: `<div class="auth-simple">
    <div class="auth-card form rise">
      <a routerLink="/" class="brand" style="justify-content:center"
        ><span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></a
      >
      @if (state() === 'working') {
        <div class="big-ico"><app-icon name="shield" /></div>
        <h2 style="text-align:center">Confirming your email…</h2>
        <div class="skeleton" style="height:1.1rem"></div>
      }
      @if (state() === 'failed') {
        <div class="big-ico bad"><app-icon name="alert" /></div>
        <h2 style="text-align:center">That link didn't work</h2>
        <p class="muted" style="text-align:center;margin:0">{{ message() }}</p>
        <label
          >Your email<input
            type="email"
            [(ngModel)]="email"
            name="e"
            placeholder="you@example.com"
            autocomplete="email"
        /></label>
        <button class="btn" type="button" (click)="resend()" [disabled]="!email || busy()">
          {{ busy() ? 'Sending…' : 'Send me a new link' }}
        </button>
        <a routerLink="/login" class="link" style="text-align:center">Back to sign in</a>
      }
    </div>
  </div>`,
})
export class VerifyEmailComponent {
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);
  state = signal<'working' | 'failed'>('working');
  message = signal('');
  busy = signal(false);
  email = '';
  constructor() {
    inject(SeoService).private();
    const token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
    this.auth.verifyEmail(token).subscribe({
      next: () => {
        this.toast.success(
          'Email confirmed',
          "Your account is active. Let's set up your portfolio.",
        );
        this.router.navigate(['/admin/setup']);
      },
      error: (e) => {
        this.message.set(errMsg(e, 'This link is invalid or has expired.'));
        this.state.set('failed');
      },
    });
  }
  resend() {
    this.busy.set(true);
    this.auth
      .resendVerification(this.email)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () =>
          this.toast.success(
            'Email sent',
            'If this address needs confirming, a new link is on its way.',
          ),
        error: (e) =>
          this.toast.error('Could not send', errMsg(e, 'Please try again in a few minutes.')),
      });
  }
}

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [RouterLink, FormsModule, IconComponent],
  template: `<div class="auth-simple">
    <div class="auth-card form rise">
      <a routerLink="/" class="brand" style="justify-content:center"
        ><span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></a
      >
      @if (!sent()) {
        <form class="form" (ngSubmit)="go()" #f="ngForm" style="display:grid;gap:1rem">
          <div class="big-ico"><app-icon name="mail" /></div>
          <h2 style="text-align:center">Forgot your password?</h2>
          <p class="muted" style="text-align:center;margin:0">
            Enter your email and we'll send you a link to choose a new one.
          </p>
          <label
            >Email<input
              type="email"
              name="email"
              [(ngModel)]="email"
              required
              autocomplete="email"
              placeholder="you@example.com"
          /></label>
          <button class="btn" [disabled]="f.invalid || busy()">
            {{ busy() ? 'Sending…' : 'Send reset link' }}
          </button>
          @if (error()) {
            <p class="err">{{ error() }}</p>
          }
          <a routerLink="/login" class="link" style="text-align:center">Back to sign in</a>
        </form>
      } @else {
        <div class="big-ico"><app-icon name="check" /></div>
        <h2 style="text-align:center">Check your inbox</h2>
        <p class="muted" style="text-align:center;margin:0">
          If an account exists for <b>{{ email }}</b
          >, a reset link is on its way. It works for 1 hour.
        </p>
        <a routerLink="/login" class="btn ghost" style="justify-content:center">Back to sign in</a>
      }
    </div>
  </div>`,
})
export class ForgotPasswordComponent {
  private auth = inject(AuthService);
  email = '';
  busy = signal(false);
  sent = signal(false);
  error = signal('');
  constructor() {
    inject(SeoService).private();
  }
  go() {
    this.busy.set(true);
    this.error.set('');
    this.auth
      .forgotPassword(this.email)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => this.sent.set(true),
        error: (e) => this.error.set(errMsg(e, 'Could not send the email. Please try again.')),
      });
  }
}

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [RouterLink, FormsModule, IconComponent],
  template: `<div class="auth-simple">
    <div class="auth-card form rise">
      <a routerLink="/" class="brand" style="justify-content:center"
        ><span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></a
      >
      <form class="form" (ngSubmit)="go()" #f="ngForm" style="display:grid;gap:1rem">
        <div class="big-ico"><app-icon name="shield" /></div>
        <h2 style="text-align:center">Choose a new password</h2>
        <label
          >New password <small>(at least 8 characters)</small>
          <span class="pw"
            ><input
              name="pw"
              [type]="show() ? 'text' : 'password'"
              [(ngModel)]="pw"
              required
              minlength="8"
              maxlength="128"
              autocomplete="new-password" />
            <button
              type="button"
              (click)="show.set(!show())"
              [attr.aria-label]="show() ? 'Hide password' : 'Show password'"
            >
              <app-icon [name]="show() ? 'eyeoff' : 'eye'" /></button></span
        ></label>
        <label
          >Repeat it<input
            name="pw2"
            type="password"
            [(ngModel)]="pw2"
            required
            autocomplete="new-password"
        /></label>
        <button class="btn" [disabled]="f.invalid || busy()">
          {{ busy() ? 'Saving…' : 'Save new password' }}
        </button>
        @if (error()) {
          <p class="err">
            {{ error() }} <a routerLink="/forgot-password" class="link">Request a new link</a>
          </p>
        }
      </form>
    </div>
  </div>`,
})
export class ResetPasswordComponent {
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  pw = '';
  pw2 = '';
  busy = signal(false);
  error = signal('');
  show = signal(false);
  constructor() {
    inject(SeoService).private();
  }
  go() {
    if (this.pw !== this.pw2) {
      this.error.set('The two passwords do not match.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.auth
      .resetPassword(this.token, this.pw)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Password updated', 'You can now sign in with your new password.');
          this.router.navigate(['/login']);
        },
        error: (e) => this.error.set(errMsg(e, 'Could not reset the password.')),
      });
  }
}
