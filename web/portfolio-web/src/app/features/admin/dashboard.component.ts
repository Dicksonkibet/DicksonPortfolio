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
  <!-- HEADER -->
  <div class="db-top rise">
    <div>
      <span class="db-eyebrow">Overview</span>
      <h1>Welcome back@if (auth.user()?.username) {, <span class="gradient-text">{{ auth.user()?.username }}</span>}</h1>
      <p>A quick overview of everything on your portfolio.</p>
    </div>
    <a [routerLink]="['/u', auth.user()?.username]" class="db-btn ghost"><app-icon name="external" />Preview my page</a>
  </div>

  <!-- ACCOUNT STATUS -->
  @if (acc(); as a) {
    @if (!a.canEdit) { <div class="db-alert" role="alert"><app-icon name="alert" /><span>Your account is read-only right now, so you can't change content. Contact the administrator.</span></div> }
    @if (!a.isPublished) { <div class="db-alert" role="alert"><app-icon name="alert" /><span>Your public page is hidden by the administrator.</span></div> }
  }

  <!-- SETUP PROGRESS -->
  @if (score(); as s) {
    <section class="db-setup rise" style="--d:.02s">
      <div class="db-ring" [style.--p]="s.percent" role="img" [attr.aria-label]="s.percent + ' percent complete'"><b>{{ s.percent }}%</b></div>
      <div class="db-setup-body">
        @if (s.percent < 100) {
          <h3>Complete your portfolio</h3>
          <p>Next: {{ nextSteps(s.checks) }}</p>
          <a class="db-btn" routerLink="../setup" [queryParams]="{ step: firstStep(s.checks) }">Continue setup <app-icon name="arrow" /></a>
        } @else {
          <h3>Your portfolio is complete</h3>
          <p>Share your page, or download a professional CV built from it.</p>
          <a class="db-btn" routerLink="../cv"><app-icon name="download" />Download my CV</a>
        }
      </div>
    </section>
  }

  <!-- STATS -->
  <div class="db-stats">
    @for (r of resources; track r.path; let i = $index) {
      <a class="db-stat rise" [routerLink]="'../' + r.path" [style.--d]="i * .06 + 's'">
        <span class="db-ico"><app-icon [name]="r.icon ?? 'folder'" /></span>
        <div><b>{{ counts()[r.path] ?? '–' }}</b><span>{{ r.title }}</span></div>
      </a>
    }
  </div>

  <!-- PLAN USAGE -->
  @if (acc(); as a) {
    <section class="db-card rise" style="--d:.2s">
      <div class="db-title"><h3>Plan usage</h3><span class="db-hint">Your current plan limits</span></div>
      <div class="db-usage">
        @for (u of usage(a); track u.label) {
          <div>
            <div class="db-usage-row"><span>{{ u.label }}</span><b>{{ u.used }} / {{ u.max }}</b></div>
            <div class="db-bar" [class.warn]="u.pct >= 90"><i [style.width.%]="u.pct"></i></div>
          </div>
        }
      </div>
    </section>
  }

  <!-- MESSAGES -->
  <section class="db-card flush rise" style="--d:.3s">
    <div class="db-title pad"><h3>Latest messages</h3><a routerLink="../messages" class="db-link">View all <app-icon name="arrow" /></a></div>
    <div class="db-table-wrap">
      <table class="db-table">
        <thead><tr><th>From</th><th>Email</th><th>Message</th><th>Received</th></tr></thead>
        <tbody>
          @for (m of latest(); track m.id) {
            <tr>
              <td><span class="db-from"><span class="db-av">{{ initial(m['name']) }}</span><b>{{ m['name'] }}</b></span></td>
              <td class="muted">{{ m['email'] }}</td>
              <td class="msg">{{ m['message'] }}</td>
              <td class="muted nowrap">{{ when(m['createdAt']) }}</td>
            </tr>
          } @empty { <tr><td colspan="4" class="db-empty"><app-icon name="mail" /><span>No messages yet. They'll show up here when visitors contact you.</span></td></tr> }
        </tbody>
      </table>
    </div>
  </section>`,
  styles: [`
    :host { display: block; --db-accent: #0f9d77; --db-line: color-mix(in srgb, currentColor 13%, transparent); --db-soft: color-mix(in srgb, currentColor 5%, transparent); --db-muted: color-mix(in srgb, currentColor 65%, transparent); }
    a { text-decoration: none; color: inherit; }
    h1, h3, p { margin: 0; }
    p { color: var(--db-muted); }

    /* header */
    .db-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.6rem; }
    .db-eyebrow { display: inline-block; margin-bottom: .4rem; font-size: .74rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--db-accent); }
    .db-top h1 { font-size: clamp(1.6rem, 3vw, 2.2rem); font-weight: 800; letter-spacing: -.02em; line-height: 1.15; }
    .db-top p { margin-top: .35rem; }

    /* buttons + links */
    .db-btn { display: inline-flex; align-items: center; gap: .5rem; padding: .6rem 1.1rem; border-radius: 999px; font-weight: 600; font-size: .9rem; background: var(--db-accent); color: #fff; border: 1px solid transparent; cursor: pointer; transition: transform .15s, box-shadow .15s; box-shadow: 0 6px 18px -8px var(--db-accent); }
    .db-btn:hover { transform: translateY(-1px); box-shadow: 0 10px 24px -8px var(--db-accent); color: #fff; }
    .db-btn.ghost { background: transparent; color: inherit; border-color: var(--db-line); box-shadow: none; }
    .db-btn.ghost:hover { background: var(--db-soft); color: inherit; }
    .db-link { display: inline-flex; align-items: center; gap: .4rem; font-size: .9rem; font-weight: 600; color: var(--db-accent); }
    .db-link:hover { text-decoration: underline; }

    /* alerts */
    .db-alert { display: flex; align-items: flex-start; gap: .7rem; margin-bottom: .8rem; padding: .85rem 1.1rem; border-radius: 14px; font-size: .92rem; line-height: 1.5; color: #b42318; background: color-mix(in srgb, #ef4444 10%, transparent); border: 1px solid color-mix(in srgb, #ef4444 30%, transparent); }
    .db-alert app-icon { flex: none; margin-top: .1rem; }

    /* setup */
    .db-setup { display: flex; align-items: center; gap: 1.5rem; margin: 1.2rem 0 1.4rem; padding: 1.5rem; border-radius: 20px; border: 1px solid color-mix(in srgb, var(--db-accent) 35%, transparent); background: linear-gradient(135deg, color-mix(in srgb, var(--db-accent) 12%, transparent), var(--db-soft)); }
    .db-ring { --p: 0; position: relative; flex: none; display: grid; place-items: center; width: 84px; height: 84px; border-radius: 50%; background: conic-gradient(var(--db-accent) calc(var(--p) * 1%), var(--db-line) 0); }
    .db-ring::before { content: ""; position: absolute; inset: 9px; border-radius: 50%; background: var(--bg, Canvas); }
    .db-ring b { position: relative; font-size: 1.1rem; font-weight: 800; }
    .db-setup-body { flex: 1; min-width: 0; display: grid; gap: .3rem; justify-items: start; }
    .db-setup-body h3 { font-size: 1.15rem; font-weight: 700; }
    .db-setup-body p { font-size: .92rem; margin-bottom: .6rem; }

    /* stats */
    .db-stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 1rem; margin-bottom: 1.4rem; }
    .db-stat { display: flex; align-items: center; gap: .9rem; padding: 1.1rem 1.2rem; border-radius: 16px; border: 1px solid var(--db-line); background: var(--db-soft); transition: transform .2s, border-color .2s, box-shadow .2s; }
    .db-stat:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--db-accent) 50%, transparent); box-shadow: 0 16px 34px -24px var(--db-accent); }
    .db-stat b { display: block; font-size: 1.6rem; font-weight: 800; line-height: 1.1; }
    .db-stat span { font-size: .85rem; color: var(--db-muted); }
    .db-ico { display: inline-grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: 12px; background: color-mix(in srgb, var(--db-accent) 14%, transparent); color: var(--db-accent); }

    /* cards */
    .db-card { margin-bottom: 1.4rem; padding: 1.4rem; border-radius: 18px; border: 1px solid var(--db-line); background: var(--db-soft); }
    .db-card.flush { padding: 0; overflow: hidden; }
    .db-title { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; margin-bottom: 1rem; }
    .db-title.pad { margin: 0; padding: 1.3rem 1.4rem 1rem; }
    .db-title h3 { font-size: 1.08rem; font-weight: 700; }
    .db-hint { font-size: .82rem; color: var(--db-muted); }

    /* usage */
    .db-usage { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 1.4rem; }
    .db-usage-row { display: flex; justify-content: space-between; margin-bottom: .45rem; font-size: .88rem; }
    .db-usage-row span { color: var(--db-muted); }
    .db-bar { height: 8px; border-radius: 99px; background: var(--db-line); overflow: hidden; }
    .db-bar i { display: block; height: 100%; border-radius: 99px; background: var(--db-accent); transition: width .4s; }
    .db-bar.warn i { background: #f59e0b; }

    /* table */
    .db-table-wrap { overflow-x: auto; }
    .db-table { width: 100%; border-collapse: collapse; font-size: .9rem; }
    .db-table th { padding: .7rem 1.4rem; text-align: left; font-size: .74rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--db-muted); border-top: 1px solid var(--db-line); border-bottom: 1px solid var(--db-line); background: var(--db-soft); white-space: nowrap; }
    .db-table td { padding: .9rem 1.4rem; border-bottom: 1px solid var(--db-line); vertical-align: middle; }
    .db-table tbody tr:last-child td { border-bottom: 0; }
    .db-table tbody tr:hover { background: var(--db-soft); }
    .db-table .muted { color: var(--db-muted); }
    .db-table .msg { max-width: 340px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .db-table .nowrap { white-space: nowrap; }
    .db-from { display: inline-flex; align-items: center; gap: .6rem; white-space: nowrap; }
    .db-av { display: inline-grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: color-mix(in srgb, var(--db-accent) 16%, transparent); color: var(--db-accent); font-size: .78rem; font-weight: 800; }
    .db-empty { text-align: center; padding: 2.4rem 1rem !important; color: var(--db-muted); }
    .db-empty span { display: block; margin-top: .5rem; }

    @media (max-width: 640px) {
      .db-setup { flex-direction: column; text-align: center; }
      .db-setup-body { justify-items: center; }
      .db-top .db-btn { width: 100%; justify-content: center; }
    }
    @media (prefers-reduced-motion: reduce) { .db-stat, .db-btn, .db-bar i { transition: none; } }
  `],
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

  usage(a: Account) {
    const row = (label: string, used: number, max: number) => ({ label, used, max, pct: max > 0 ? Math.min(100, Math.round(used / max * 100)) : 0 });
    return [row('Projects', a.projects, a.maxProjects), row('Skills', a.skills, a.maxSkills), row('Experience entries', a.experience, a.maxExperience)];
  }
  initial(v: unknown) { return (String(v ?? '?').trim()[0] ?? '?').toUpperCase(); }
  when(v: unknown) { const d = new Date(String(v)); return isNaN(d.getTime()) ? String(v ?? '') : d.toLocaleString(); }
}