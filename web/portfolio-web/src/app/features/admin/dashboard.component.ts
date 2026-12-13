import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of, catchError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Account, Portfolio, Row } from '../../core/models';
import { completeness } from '../../core/completeness';
import { AuthService } from '../../core/auth.service';
import { IconComponent } from '../../shared/icon.component';
import { RESOURCES } from './resources';

@Component({
  selector: 'app-dashboard', standalone: true, imports: [RouterLink, IconComponent],
  template: `
  <div class="topbar rise">
    <div><h1>Dashboard</h1><p>A quick overview of everything on your portfolio.</p></div>
    <a [routerLink]="['/u', auth.user()?.username]" class="btn ghost sm"><app-icon name="external" />Preview my page</a>
  </div>

  @if (acc(); as a) {
    @if (!a.canEdit) { <p class="err" style="margin-bottom:1rem">Your account is read-only right now, so you can't change content. Contact the administrator.</p> }
    @if (!a.isPublished) { <p class="err" style="margin-bottom:1rem">Your public page is hidden by the administrator.</p> }
    <p class="muted" style="margin:0 0 1rem;font-size:.85rem">Plan limits: {{ a.projects }}/{{ a.maxProjects }} projects · {{ a.skills }}/{{ a.maxSkills }} skills · {{ a.experience }}/{{ a.maxExperience }} experience entries</p>
  }

  @if (score(); as s) {
    <section class="card setup-card rise" style="--d:.02s">
      <div class="ring sm" [style.--p]="s.percent"><b>{{ s.percent }}%</b></div>
      <div style="flex:1;min-width:0">
        @if (s.percent < 100) {
          <h3>Complete your portfolio</h3>
          <p class="muted" style="margin:.2rem 0 .8rem;font-size:.9rem">Next: {{ nextSteps(s.checks) }}</p>
          <a class="btn sm" routerLink="../setup" [queryParams]="{ step: firstStep(s.checks) }">Continue setup <app-icon name="arrow" /></a>
        } @else {
          <h3>Your portfolio is complete</h3>
          <p class="muted" style="margin:.2rem 0 .8rem;font-size:.9rem">Share your page, or download a professional CV built from it.</p>
          <a class="btn sm" routerLink="../cv"><app-icon name="download" />Download my CV</a>
        }
      </div>
    </section>
  }

  <div class="stat-grid">
    @for (r of resources; track r.path; let i = $index) {
      <a class="card hover stat rise" [routerLink]="'../' + r.path" [style.--d]="i * .06 + 's'">
        <span class="ico"><app-icon [name]="r.icon ?? 'folder'" /></span>
        <div><b>{{ counts()[r.path] ?? '–' }}</b><span>{{ r.title }}</span></div>
      </a>
    }
  </div>

  <div class="card rise" style="--d:.3s;padding:0">
    <div class="panel-title" style="padding:1.3rem 1.4rem 0"><h3>Latest messages</h3><a routerLink="../messages" class="link">View all <app-icon name="arrow" /></a></div>
    <div class="tablewrap">
      <table>
        <thead><tr><th>From</th><th>Email</th><th>Message</th><th>Received</th></tr></thead>
        <tbody>
          @for (m of latest(); track m.id) {
            <tr><td><b>{{ m['name'] }}</b></td><td class="muted">{{ m['email'] }}</td><td class="msg">{{ m['message'] }}</td><td class="muted" style="white-space:nowrap">{{ when(m['createdAt']) }}</td></tr>
          } @empty { <tr><td colspan="4" class="empty">No messages yet.</td></tr> }
        </tbody>
      </table>
    </div>
  </div>`,
})
export class DashboardComponent {
  private api = inject(ApiService);
  auth = inject(AuthService);
  acc = signal<Account | null>(null);
  resources = RESOURCES;
  me = signal<Portfolio | null>(null);
  score = computed(() => this.me() ? completeness(this.me()) : null);
  nextSteps(c: { done: boolean; label: string }[]) { return c.filter(x => !x.done).slice(0, 3).map(x => x.label.toLowerCase()).join(', '); }
  firstStep(c: { done: boolean; step: string }[]) { return c.find(x => !x.done)?.step ?? 'finish'; }
  counts = signal<Partial<Record<string, number>>>({});
  latest = signal<Row[]>([]);

  constructor() {
    this.api.account().subscribe({ next: a => this.acc.set(a), error: () => {} });
    this.api.ownPortfolio().subscribe({ next: p => this.me.set(p), error: () => {} });
    const calls = Object.fromEntries(RESOURCES.map(r => [r.path, this.api.list(r.path).pipe(catchError(() => of<Row[]>([])))]));
    forkJoin(calls).subscribe(res => {
      this.counts.set(Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.length])));
      this.latest.set([...(res['messages'] ?? [])].sort((a, b) => String(b['createdAt']).localeCompare(String(a['createdAt']))).slice(0, 5));
    });
  }
  when(v: unknown) { const d = new Date(String(v)); return isNaN(d.getTime()) ? String(v ?? '') : d.toLocaleString(); }
}
