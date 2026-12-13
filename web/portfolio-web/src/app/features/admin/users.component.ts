import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { UserAdmin, errMsg } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-users', standalone: true, imports: [FormsModule, IconComponent],
  template: `
  <div class="topbar rise"><div><h1>Users</h1><p>Everyone with an account · {{ rows().length }} total. Control what each person can do.</p></div></div>
  <div class="card tablewrap rise" style="--d:.08s">
    <table>
      <thead><tr><th>User</th><th>Status</th><th>Content</th><th>Updates</th><th>Last sign-in</th><th style="text-align:right">Actions</th></tr></thead>
      <tbody>
        @for (u of rows(); track u.id) {
          <tr>
            <td data-label="User"><b>{{ u.username }}</b>@if (u.role === 'superadmin') { <span class="tag">superadmin</span> }<br><span class="muted">{{ u.email }}</span></td>
            <td data-label="Status">
              @if (!u.isActive) { <span class="tag">suspended</span> }
              @if (!u.emailVerified) { <span class="tag">unverified</span> }
              @if (u.isActive && !u.isPublished) { <span class="tag">hidden</span> }
              @if (u.isActive && !u.canEdit) { <span class="tag">read-only</span> }
              @if (u.isActive && u.isPublished && u.canEdit) { <span class="tag">active</span> }
            </td>
            <td class="muted" data-label="Content">{{ u.projects }}/{{ u.maxProjects }} projects · {{ u.skills }}/{{ u.maxSkills }} skills · {{ u.experience }}/{{ u.maxExperience }} roles · {{ u.messages }} msgs</td>
            <td data-label="Updates">{{ u.updates }}</td>
            <td class="muted" data-label="Last sign-in" style="white-space:nowrap">{{ u.lastLoginAt ? when(u.lastLoginAt) : 'never' }}</td>
            <td class="actions" data-label="">
              <a class="icon-btn" [href]="'/u/' + u.username" target="_blank" rel="noopener" aria-label="View page"><app-icon name="external" /></a>
              <button type="button" class="icon-btn" (click)="edit(u)" aria-label="Edit restrictions"><app-icon name="edit" /></button>
              <button type="button" class="icon-btn danger" (click)="del(u)" [disabled]="u.id === me()?.id" aria-label="Delete user"><app-icon name="trash" /></button>
            </td>
          </tr>
        } @empty { <tr><td colspan="6" class="empty">{{ loading() ? 'Loading…' : 'No users.' }}</td></tr> }
      </tbody>
    </table>
  </div>

  @if (form(); as f) {
    <div class="backdrop" (click)="form.set(null)"></div>
    <form class="drawer form" (ngSubmit)="save()">
      <header><h3>{{ f.username }}</h3><button type="button" class="icon-btn" (click)="form.set(null)" aria-label="Close"><app-icon name="x" /></button></header>
      <p class="muted" style="margin:0">{{ f.email }}</p>
      <label class="check"><input type="checkbox" name="isActive" [(ngModel)]="f.isActive" [disabled]="f.id === me()?.id"><span>Account active <small>(off = suspended: cannot sign in, page hidden)</small></span></label>
      <label class="check"><input type="checkbox" name="emailVerified" [(ngModel)]="f.emailVerified"><span>Email verified <small>(untick to require them to confirm again; tick to let someone in manually)</small></span></label>
      <label class="check"><input type="checkbox" name="isPublished" [(ngModel)]="f.isPublished"><span>Public page visible</span></label>
      <label class="check"><input type="checkbox" name="canEdit" [(ngModel)]="f.canEdit"><span>Can edit content <small>(off = read-only)</small></span></label>
      <label class="check"><input type="checkbox" name="canUploadPhoto" [(ngModel)]="f.canUploadPhoto"><span>Can upload a profile photo</span></label>
      <label>Max projects<input type="number" name="mp" min="0" max="1000" [(ngModel)]="f.maxProjects"></label>
      <label>Max skills<input type="number" name="ms" min="0" max="1000" [(ngModel)]="f.maxSkills"></label>
      <label>Max experience entries<input type="number" name="me" min="0" max="1000" [(ngModel)]="f.maxExperience"></label>
      <label>Role
        <select name="role" [(ngModel)]="f.role" [disabled]="f.id === me()?.id"><option value="user">user</option><option value="superadmin">superadmin</option></select>
      </label>
      <label>Private admin note<textarea name="note" rows="3" maxlength="500" [(ngModel)]="f.adminNote"></textarea></label>
      <div class="cta">
        <button type="submit" class="btn" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save' }}</button>
        <button type="button" class="btn ghost" (click)="reset(f)" [disabled]="saving()">Reset password…</button>
      </div>
    </form>
  }`,
})
export class UsersComponent {
  private api = inject(ApiService);
  me = inject(AuthService).user;
  rows = signal<UserAdmin[]>([]); form = signal<UserAdmin | null>(null);
  private notify = inject(ToastService);
  loading = signal(false); saving = signal(false);
  constructor() { this.load(); }
  load() { this.loading.set(true); this.api.users().pipe(finalize(() => this.loading.set(false))).subscribe({ next: r => this.rows.set(r), error: e => this.toast(errMsg(e, 'Failed to load users.'), true) }); }
  edit(u: UserAdmin) { this.form.set({ ...u }); }
  save() {
    const f = this.form(); if (!f || this.saving()) return;
    this.saving.set(true);
    this.api.updateUser(f.id, f).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.notify.success('Restrictions saved', `${f.username}'s account was updated. It takes effect immediately.`); this.form.set(null); this.load(); }, error: e => this.toast(errMsg(e, 'Save failed.'), true) });
  }
  reset(f: UserAdmin) {
    const pw = prompt(`New password for ${f.username} (min 8 characters). Tell them to change it after signing in.`);
    if (!pw) return;
    this.api.resetPassword(f.id, pw).subscribe({ next: () => this.notify.success('Password reset', `Give ${f.username} the new password and ask them to change it.`), error: e => this.toast(errMsg(e, 'Reset failed.'), true) });
  }
  del(u: UserAdmin) {
    if (!confirm(`Permanently delete ${u.username} and ALL of their portfolio data? This cannot be undone.`)) return;
    this.api.deleteUser(u.id).subscribe({ next: () => { this.notify.success('User deleted', `${u.username} and all their data were removed.`); this.load(); }, error: e => this.toast(errMsg(e, 'Delete failed.'), true) });
  }
  when(v: string) { const d = new Date(v); return isNaN(d.getTime()) ? v : d.toLocaleString(); }
  private toast(t: string, err = false) { if (err) this.notify.error('Something went wrong', t); else this.notify.success(t); }
}
