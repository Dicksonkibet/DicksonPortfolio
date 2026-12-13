import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/models';
import { SeoService } from '../../core/seo.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

/*
 * Shared Bootstrap layout used by every screen below:
 *   .min-vh-100 + d-flex + align-items-center + justify-content-center
 *   centers the card both vertically and horizontally.
 *   The card is capped at 440px and shrinks on small screens.
 */

@Component({
  selector: 'app-check-email',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="container min-vh-100 d-flex align-items-center justify-content-center py-4">
      <div class="card border-0 shadow w-100" style="max-width: 440px">
        <div class="card-body p-4 p-md-5 text-center d-grid gap-3">
          <a routerLink="/" class="brand d-flex align-items-center justify-content-center gap-2 text-decoration-none fw-bold fs-5">
            <span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span>
          </a>
          <div class="fs-1 d-flex justify-content-center"><app-icon name="mail" /></div>
          <h2 class="h4 mb-0">Check your inbox</h2>
          <p class="text-muted mb-0">
            We sent a confirmation link to <b>{{ email }}</b
            >. Click it to activate your account. It works for 48 hours.
          </p>
          <button class="btn btn-primary" (click)="resend()" [disabled]="wait() > 0 || busy()">
            {{ wait() > 0 ? 'Resend in ' + wait() + 's' : busy() ? 'Sending…' : 'Resend the email' }}
          </button>
          <p class="text-muted small mb-0">
            Nothing after a minute? Check your spam folder, or make sure the address is right.
          </p>
          <a routerLink="/login" class="link-primary">Back to sign in</a>
        </div>
      </div>
    </div>
  `,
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
  template: `
    <div class="container min-vh-100 d-flex align-items-center justify-content-center py-4">
      <div class="card border-0 shadow w-100" style="max-width: 440px">
        <div class="card-body p-4 p-md-5 text-center d-grid gap-3">
          <a routerLink="/" class="brand d-flex align-items-center justify-content-center gap-2 text-decoration-none fw-bold fs-5">
            <span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span>
          </a>

          @if (state() === 'working') {
            <div class="fs-1 d-flex justify-content-center"><app-icon name="shield" /></div>
            <h2 class="h4 mb-0">Confirming your email…</h2>
            <div class="d-flex justify-content-center">
              <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Loading…</span>
              </div>
            </div>
          }

          @if (state() === 'failed') {
            <div class="fs-1 text-danger d-flex justify-content-center"><app-icon name="alert" /></div>
            <h2 class="h4 mb-0">That link didn't work</h2>
            <p class="text-muted mb-0">{{ message() }}</p>
            <div class="text-start">
              <label for="verify-email" class="form-label">Your email</label>
              <input
                id="verify-email"
                type="email"
                class="form-control"
                [(ngModel)]="email"
                name="e"
                placeholder="you@example.com"
                autocomplete="email"
              />
            </div>
            <button class="btn btn-primary" type="button" (click)="resend()" [disabled]="!email || busy()">
              {{ busy() ? 'Sending…' : 'Send me a new link' }}
            </button>
            <a routerLink="/login" class="link-primary">Back to sign in</a>
          }
        </div>
      </div>
    </div>
  `,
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
  template: `
    <div class="container min-vh-100 d-flex align-items-center justify-content-center py-4">
      <div class="card border-0 shadow w-100" style="max-width: 440px">
        <div class="card-body p-4 p-md-5 text-center d-grid gap-3">
          <a routerLink="/" class="brand d-flex align-items-center justify-content-center gap-2 text-decoration-none fw-bold fs-5">
            <span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span>
          </a>

          @if (!sent()) {
            <form (ngSubmit)="go()" #f="ngForm" class="d-grid gap-3">
              <div class="fs-1 d-flex justify-content-center"><app-icon name="mail" /></div>
              <h2 class="h4 mb-0">Forgot your password?</h2>
              <p class="text-muted mb-0">
                Enter your email and we'll send you a link to choose a new one.
              </p>
              <div class="text-start">
                <label for="fp-email" class="form-label">Email</label>
                <input
                  id="fp-email"
                  type="email"
                  name="email"
                  class="form-control"
                  [(ngModel)]="email"
                  required
                  autocomplete="email"
                  placeholder="you@example.com"
                />
              </div>
              <button class="btn btn-primary" [disabled]="f.invalid || busy()">
                {{ busy() ? 'Sending…' : 'Send reset link' }}
              </button>
              @if (error()) {
                <div class="alert alert-danger py-2 mb-0" role="alert">{{ error() }}</div>
              }
              <a routerLink="/login" class="link-primary">Back to sign in</a>
            </form>
          } @else {
            <div class="fs-1 text-success d-flex justify-content-center"><app-icon name="check" /></div>
            <h2 class="h4 mb-0">Check your inbox</h2>
            <p class="text-muted mb-0">
              If an account exists for <b>{{ email }}</b
              >, a reset link is on its way. It works for 1 hour.
            </p>
            <a routerLink="/login" class="btn btn-outline-secondary">Back to sign in</a>
          }
        </div>
      </div>
    </div>
  `,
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
  template: `
    <div class="container min-vh-100 d-flex align-items-center justify-content-center py-4">
      <div class="card border-0 shadow w-100" style="max-width: 440px">
        <div class="card-body p-4 p-md-5 text-center d-grid gap-3">
          <a routerLink="/" class="brand d-flex align-items-center justify-content-center gap-2 text-decoration-none fw-bold fs-5">
            <span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span>
          </a>

          <form (ngSubmit)="go()" #f="ngForm" class="d-grid gap-3">
            <div class="fs-1 d-flex justify-content-center"><app-icon name="shield" /></div>
            <h2 class="h4 mb-0">Choose a new password</h2>

            <div class="text-start">
              <label for="rp-pw" class="form-label">
                New password <small class="text-muted">(at least 8 characters)</small>
              </label>
              <div class="input-group">
                <input
                  id="rp-pw"
                  name="pw"
                  class="form-control"
                  [type]="show() ? 'text' : 'password'"
                  [(ngModel)]="pw"
                  required
                  minlength="8"
                  maxlength="128"
                  autocomplete="new-password"
                />
                <button
                  type="button"
                  class="btn btn-outline-secondary d-flex align-items-center"
                  (click)="show.set(!show())"
                  [attr.aria-label]="show() ? 'Hide password' : 'Show password'"
                >
                  <app-icon [name]="show() ? 'eyeoff' : 'eye'" />
                </button>
              </div>
            </div>

            <div class="text-start">
              <label for="rp-pw2" class="form-label">Repeat it</label>
              <input
                id="rp-pw2"
                name="pw2"
                type="password"
                class="form-control"
                [(ngModel)]="pw2"
                required
                autocomplete="new-password"
              />
            </div>

            <button class="btn btn-primary" [disabled]="f.invalid || busy()">
              {{ busy() ? 'Saving…' : 'Save new password' }}
            </button>

            @if (error()) {
              <div class="alert alert-danger py-2 mb-0" role="alert">
                {{ error() }} <a routerLink="/forgot-password" class="alert-link">Request a new link</a>
              </div>
            }
          </form>
        </div>
      </div>
    </div>
  `,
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