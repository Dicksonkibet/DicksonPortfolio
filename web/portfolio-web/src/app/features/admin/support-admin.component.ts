import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AdminTicket, errMsg } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

type Draft = { reply: string; status: 'open' | 'resolved' };

@Component({
  selector: 'app-support-admin', standalone: true, imports: [FormsModule, DatePipe, IconComponent],
  template: `
  <div class="topbar rise">
    <div><h1>Support inbox</h1><p>{{ openCount() }} open · {{ tickets().length }} total</p></div>
    <div class="seg"><button type="button" [class.on]="filter() === 'open'" (click)="filter.set('open')">Open</button><button type="button" [class.on]="filter() === 'all'" (click)="filter.set('all')">All</button></div>
  </div>
  @for (t of shown(); track t.id) {
    <article class="card ticket rise">
      <header><b>{{ t.subject }}</b><span class="tag" [class.ok]="t.status === 'resolved'">{{ t.status }}</span></header>
      <p class="muted" style="margin:.2rem 0 .6rem;font-size:.8rem">{{ t.username }} · {{ t.email }} · {{ t.createdAt | date: 'medium' }}</p>
      <p class="ticket-msg">{{ t.message }}</p>
      <form class="form" (ngSubmit)="save(t)" style="margin-top:.8rem">
        <label>Your reply<textarea [name]="'r' + t.id" rows="3" maxlength="2000" [(ngModel)]="draft(t).reply"></textarea></label>
        <div class="cta">
          <select [name]="'s' + t.id" [(ngModel)]="draft(t).status" style="max-width:11rem"><option value="open">open</option><option value="resolved">resolved</option></select>
          <button class="btn sm" [disabled]="busy() === t.id"><app-icon name="send" />{{ busy() === t.id ? 'Saving…' : 'Save' }}</button>
        </div>
      </form>
    </article>
  } @empty { <p class="muted">{{ loading() ? 'Loading…' : 'Nothing here — all caught up.' }}</p> }`,
})
export class SupportAdminComponent {
  private api = inject(ApiService); private notify = inject(ToastService);
  tickets = signal<AdminTicket[]>([]); loading = signal(true); busy = signal(0); filter = signal<'open' | 'all'>('open');
  private drafts = new Map<number, Draft>();
  openCount = computed(() => this.tickets().filter(t => t.status === 'open').length);
  shown = computed(() => this.filter() === 'open' ? this.tickets().filter(t => t.status === 'open') : this.tickets());
  constructor() { this.load(); }
  draft(t: AdminTicket): Draft { let d = this.drafts.get(t.id); if (!d) { d = { reply: t.adminReply, status: t.status }; this.drafts.set(t.id, d); } return d; }
  load() { this.api.adminTickets().pipe(finalize(() => this.loading.set(false))).subscribe({ next: t => { this.drafts.clear(); this.tickets.set(t); }, error: e => this.notify.error('Could not load the inbox', errMsg(e, 'Please try again.')) }); }
  save(t: AdminTicket) {
    const d = this.draft(t); this.busy.set(t.id);
    this.api.replyTicket(t.id, d.reply, d.status).pipe(finalize(() => this.busy.set(0))).subscribe({
      next: () => { this.notify.success(d.status === 'resolved' ? 'Marked as resolved' : 'Reply saved', `${t.username} will see it in their dashboard.`); this.load(); },
      error: e => this.notify.error('Could not save', errMsg(e, 'Please try again.')) });
  }
}
