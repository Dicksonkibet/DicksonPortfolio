import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Account, errMsg } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-account', standalone: true, imports: [FormsModule, IconComponent],
  template: `
  <div class="topbar rise"><div><h1>Account</h1><p>Your sign-in details and your public link.</p></div></div>
  @if (acc(); as a) {
    <div class="card rise" style="--d:.06s;margin-bottom:1.4rem">
      <h3>Public link</h3>
      <p class="muted" style="margin:.4rem 0 1rem">{{ a.isPublished ? 'Share this with anyone.' : 'Your page is currently hidden by the administrator.' }}</p>
      <div style="display:flex;gap:.6rem;flex-wrap:wrap;align-items:center">
        <code style="padding:.6rem .9rem;border-radius:10px;background:var(--surface-hi)">{{ link(a.username) }}</code>
        <button class="btn ghost sm" type="button" (click)="copy(a.username)"><app-icon name="check" />{{ copied() ? 'Copied' : 'Copy' }}</button>
      </div>
      <p class="muted" style="margin:1rem 0 0;font-size:.85rem">Signed in as {{ a.email }}</p>
    </div>
  }
  <form class="card form rise" style="--d:.12s;max-width:480px" (ngSubmit)="change()" #f="ngForm">
    <h3>Change password</h3>
    <label>Current password<input name="cur" type="password" [(ngModel)]="cur" required autocomplete="current-password"></label>
    <label>New password <small>(at least 8 characters)</small><input name="next" type="password" [(ngModel)]="next" required minlength="8" maxlength="128" autocomplete="new-password"></label>
    <button class="btn" [disabled]="f.invalid || busy()">{{ busy() ? 'Saving…' : 'Update password' }}</button>
  </form>`,
})
export class AccountComponent {
  private api = inject(ApiService); private notify = inject(ToastService);
  acc = signal<Account | null>(null); cur = ''; next = ''; busy = signal(false); copied = signal(false);
  constructor() { this.api.account().subscribe(a => this.acc.set(a)); }
  link(u: string) { return `${location.origin}/u/${u}`; }
  copy(u: string) { navigator.clipboard?.writeText(this.link(u)); this.copied.set(true); this.notify.success('Link copied', this.link(u), 3000); setTimeout(() => this.copied.set(false), 2000); }
  change() {
    this.busy.set(true);
    this.api.changePassword(this.cur, this.next).subscribe({
      next: () => { this.notify.success('Password updated', 'Use your new password next time you sign in.'); this.cur = this.next = ''; this.busy.set(false); },
      error: e => { this.notify.error('Password not changed', errMsg(e, 'Could not change the password.')); this.busy.set(false); } });
  }
}
