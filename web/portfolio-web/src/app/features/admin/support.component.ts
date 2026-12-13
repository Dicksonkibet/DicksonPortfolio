import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Ticket, errMsg } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-support', standalone: true, imports: [FormsModule, DatePipe, IconComponent],
  template: `
  <div class="topbar rise"><div><h1>Help &amp; support</h1><p>Stuck, or need a limit raised? Send a request and the administrator will reply here.</p></div></div>

  <div class="two-col">
    <form class="card form rise" style="--d:.06s" (ngSubmit)="send()" #f="ngForm">
      <h3>New request</h3>
      <label>Subject<input name="subject" [(ngModel)]="subject" required maxlength="150" placeholder="e.g. Please raise my project limit"></label>
      <label>How can we help? <small>({{ message.length }}/2000)</small>
        <textarea name="message" rows="6" [(ngModel)]="message" required maxlength="2000" placeholder="Describe what you need…"></textarea>
      </label>
      <button class="btn" [disabled]="f.invalid || busy()"><app-icon name="send" />{{ busy() ? 'Sending…' : 'Send request' }}</button>
      @if (email()) { <p class="muted" style="margin:0;font-size:.85rem">Or email <a class="link" [href]="'mailto:' + email()">{{ email() }}</a></p> }
    </form>

    <div class="rise" style="--d:.12s">
      <h3 style="margin:0 0 1rem">Your requests</h3>
      @for (t of tickets(); track t.id) {
        <article class="card ticket">
          <header><b>{{ t.subject }}</b><span class="tag" [class.ok]="t.status === 'resolved'">{{ t.status }}</span></header>
          <p class="muted" style="margin:.2rem 0 .6rem;font-size:.8rem">{{ t.createdAt | date: 'medium' }}</p>
          <p class="ticket-msg">{{ t.message }}</p>
          @if (t.adminReply) { <div class="reply"><span class="muted">Reply · {{ t.repliedAt | date: 'medium' }}</span><p>{{ t.adminReply }}</p></div> }
          @else { <p class="muted" style="margin:.4rem 0 0;font-size:.85rem">Waiting for a reply…</p> }
        </article>
      } @empty { <p class="muted">{{ loading() ? 'Loading…' : 'No requests yet.' }}</p> }
    </div>
  </div>`,
})
export class SupportComponent {
  private api = inject(ApiService); private notify = inject(ToastService);
  tickets = signal<Ticket[]>([]); email = signal(''); loading = signal(true); busy = signal(false);
  subject = ''; message = '';
  constructor() { this.load(); this.api.site().subscribe({ next: s => this.email.set(s.supportEmail), error: () => {} }); }
  load() { this.api.myTickets().pipe(finalize(() => this.loading.set(false))).subscribe({ next: t => this.tickets.set(t), error: e => this.notify.error('Could not load requests', errMsg(e, 'Please try again.')) }); }
  send() {
    this.busy.set(true);
    this.api.createTicket(this.subject, this.message).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => { this.notify.success('Request sent', 'The administrator will reply right here.'); this.subject = this.message = ''; this.load(); },
      error: e => this.notify.error('Request not sent', errMsg(e, 'Please try again.')) });
  }
}
