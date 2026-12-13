import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Portfolio, errMsg } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { SeoService } from '../../core/seo.service';
import { DEFAULT_CV_OPTIONS, downloadCv } from '../cv/cv-pdf';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-home', standalone: true, imports: [FormsModule, RouterLink, IconComponent],
  template: `
  <header class="nav">
    <div class="wrap nav-in">
      <a class="brand" [routerLink]="[]" fragment="about" (click)="menu.set(false)">
        <span class="mono">@if (photo()) { <img [src]="photo()" alt=""> } @else { {{ initials() }} }</span>
        <span>{{ firstName() }}<span class="gradient-text">.</span></span>
      </a>
      <nav class="nav-links" [class.open]="menu()" (click)="menu.set(false)">
        <a [routerLink]="[]" fragment="about">About</a><a [routerLink]="[]" fragment="experience">Experience</a><a [routerLink]="[]" fragment="projects">Projects</a>
        <a [routerLink]="[]" fragment="skills">Skills</a><a [routerLink]="[]" fragment="contact">Contact</a>
        <a class="btn sm" [routerLink]="[]" fragment="contact">Hire me</a>
      </nav>
      <div style="display:flex;gap:.5rem">
        <button class="icon-btn" (click)="theme.toggle()" aria-label="Toggle theme"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
        <button class="icon-btn menu-btn" (click)="menu.set(!menu())" aria-label="Menu"><app-icon [name]="menu() ? 'x' : 'menu'" /></button>
      </div>
    </div>
  </header>

  @if (error() === 'notfound') {
    <div class="wrap notice card">
      <h3>Portfolio not found</h3>
      <p class="muted">This page doesn't exist or isn't public.</p>
      <a class="btn" routerLink="/">Back to home</a>
    </div>
  } @else if (error()) {
    <div class="wrap notice card">
      <h3>Couldn't reach the server</h3>
      <p class="muted">Please check your connection and try again in a moment.</p>
    </div>
  } @else if (!data()) {
    <main class="wrap" style="padding-top:5rem">
      <div class="skeleton" style="height:2rem;width:12rem"></div>
      <div class="skeleton" style="height:5rem;width:70%;margin:1.2rem 0"></div>
      <div class="skeleton" style="height:8rem;width:55%"></div>
    </main>
  }

  @if (data(); as d) {
  <main class="wrap">
    <!-- HERO -->
    <section class="hero" id="about">
      <div>
        <span class="pill rise"><span class="dot"></span>{{ d.profile?.availability || d.profile?.location || 'Available for opportunities' }}</span>
        <h1 class="serif rise" style="--d:.08s"><span class="gradient-text">{{ d.profile?.name }}</span></h1>
        <p class="role rise" style="--d:.16s">{{ d.profile?.title }}</p>
        <p class="lead rise" style="--d:.24s">{{ d.profile?.summary }}</p>
        <div class="cta rise" style="--d:.32s">
          <a class="btn" [routerLink]="[]" fragment="contact">Get in touch <app-icon name="arrow" /></a>
          <a class="btn ghost" [routerLink]="[]" fragment="projects">View my work</a>
          @if (d.profile?.allowCv) { <button type="button" class="btn ghost" (click)="cv(d)" [disabled]="cvBusy()"><app-icon name="download" />{{ cvBusy() ? 'Preparing…' : 'Download CV' }}</button> }
          @if (d.profile?.gitHub) { <a class="icon-btn" [href]="d.profile?.gitHub" target="_blank" rel="noopener" aria-label="GitHub"><app-icon name="github" /></a> }
          @if (d.profile?.linkedIn) { <a class="icon-btn" [href]="d.profile?.linkedIn" target="_blank" rel="noopener" aria-label="LinkedIn"><app-icon name="linkedin" /></a> }
        </div>
      </div>

      <aside class="card cert rise" style="--d:.2s" aria-label="Profile summary">
        <div class="cert-in">
          <div class="kicker">Professional Portfolio</div>
          <div class="seal" [class.has-photo]="!!photo()">
            <svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
              <defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#19e3a6"/><stop offset="1" stop-color="#f6cf6b"/></linearGradient></defs>
              <circle cx="50" cy="50" r="47" fill="none" stroke="url(#sg)" stroke-width="2" stroke-dasharray="2 4.2"/>
              <circle cx="50" cy="50" r="41" fill="none" stroke="url(#sg)" stroke-width="1" opacity=".6"/>
            </svg>
            <div class="core">@if (photo()) { <img [src]="photo()" [alt]="d.profile?.name ?? 'Profile photo'"> } @else { {{ initials() }} }</div>
          </div>
          <h3 class="serif">{{ d.profile?.name }}</h3>
          <p class="sub">{{ d.profile?.title }}</p>
          <span class="verified"><app-icon name="shield" /> Verified profile</span>
          <div class="stats">
            <div><b>{{ d.projects.length }}</b><span>Projects</span></div>
            <div><b>{{ d.experience.length }}</b><span>Roles</span></div>
            <div><b>{{ skillCount() }}</b><span>Skills</span></div>
          </div>
        </div>
      </aside>
    </section>

    <!-- EXPERIENCE -->
    <section class="block" id="experience">
      <div class="sec-head reveal"><span class="eyebrow">Career</span><h2>Experience</h2></div>
      <div class="timeline">
        @for (e of d.experience; track e.role + e.period) {
          <article class="card hover tl-item reveal">
            <div class="row">
              <div><h3>{{ e.role }}</h3><div class="company">{{ e.company }}@if (e.employmentType) { <span class="muted"> · {{ e.employmentType }}</span> }@if (e.location) { <span class="muted"> · {{ e.location }}</span> }</div></div>
              <span class="period">{{ e.period }}</span>
            </div>
            <ul class="ticks">@for (h of e.highlights; track h) { <li>{{ h }}</li> }</ul>
          </article>
        }
      </div>
    </section>

    <!-- EDUCATION -->
    @if (d.education.length) {
    <section class="block" id="education">
      <div class="sec-head reveal"><span class="eyebrow">Learning</span><h2>Education</h2></div>
      <div class="timeline">
        @for (e of d.education; track e.qualification + e.period) {
          <article class="card hover tl-item reveal">
            <div class="row">
              <div><h3>{{ e.qualification }}</h3><div class="company">{{ e.institution }}</div></div>
              <span class="period">{{ e.period }}</span>
            </div>
            @if (e.details.length) { <ul class="ticks">@for (h of e.details; track h) { <li>{{ h }}</li> }</ul> }
          </article>
        }
      </div>
    </section>
    }

    <!-- PROJECTS -->
    <section class="block" id="projects">
      <div class="sec-head reveal"><span class="eyebrow">Selected work</span><h2>Projects</h2></div>
      <div class="grid">
        @for (p of d.projects; track p.title; let i = $index) {
          <article class="card hover project reveal">
            <span class="num">{{ (i + 1).toString().padStart(2, '0') }}</span>
            @if (p.category) { <span class="cat">{{ p.category }}</span> }
            <h3>{{ p.title }}</h3>
            <p>{{ p.summary }}</p>
            <div class="chips">@for (s of p.stack; track s) { <span>{{ s }}</span> }</div>
            @if (p.liveUrl || p.repoUrl) {
              <div class="links">
                @if (p.liveUrl) { <a class="link" [href]="p.liveUrl" target="_blank" rel="noopener">Live demo <app-icon name="external" /></a> }
                @if (p.repoUrl) { <a class="link" [href]="p.repoUrl" target="_blank" rel="noopener"><app-icon name="github" /> Source</a> }
              </div>
            }
          </article>
        }
      </div>
    </section>

    <!-- SKILLS -->
    <section class="block" id="skills">
      <div class="sec-head reveal"><span class="eyebrow">Toolkit</span><h2>Skills</h2></div>
      <div class="grid">
        @for (g of d.skills; track g.category) {
          <article class="card hover skill-card reveal">
            <h3><app-icon name="award" />{{ g.category }}</h3>
            <div class="chips">@for (s of g.skills; track s.name) { <span [attr.title]="s.level || null">{{ s.name }}</span> }</div>
          </article>
        }
      </div>
    </section>

    <!-- CONTACT -->
    <section class="block" id="contact">
      <div class="sec-head reveal"><span class="eyebrow">Contact</span><h2>Let's build something great</h2></div>
      <div class="contact">
        <div class="card reveal">
          <h3>Get in touch</h3>
          <p class="muted" style="margin:.5rem 0 0">Have a project or opportunity in mind? I'd love to hear about it.</p>
          <div class="info-list">
            @if (d.profile?.email) { <a [href]="'mailto:' + d.profile?.email"><span class="ico"><app-icon name="mail" /></span>{{ d.profile?.email }}</a> }
            @if (d.profile?.phone) { <a [href]="'tel:' + d.profile?.phone"><span class="ico"><app-icon name="send" /></span>{{ d.profile?.phone }}</a> }
            @if (d.profile?.location) { <div><span class="ico"><app-icon name="pin" /></span>{{ d.profile?.location }}</div> }
            @if (d.profile?.website) { <a [href]="d.profile?.website" target="_blank" rel="noopener"><span class="ico"><app-icon name="external" /></span>Website</a> }
            @if (d.profile?.linkedIn) { <a [href]="d.profile?.linkedIn" target="_blank" rel="noopener"><span class="ico"><app-icon name="linkedin" /></span>LinkedIn</a> }
            @if (d.profile?.gitHub) { <a [href]="d.profile?.gitHub" target="_blank" rel="noopener"><span class="ico"><app-icon name="github" /></span>GitHub</a> }
          </div>
        </div>
        <form class="card form reveal" (ngSubmit)="submit()" #f="ngForm">
          <label>Your name<input name="name" [(ngModel)]="msg.name" placeholder="Jane Doe" required maxlength="100"></label>
          <label>Email<input name="email" type="email" [(ngModel)]="msg.email" placeholder="jane@company.com" required></label>
          <label>Message<textarea name="message" [(ngModel)]="msg.message" rows="5" placeholder="Tell me about your project…" required maxlength="2000"></textarea></label>
          <button class="btn" [disabled]="f.invalid || sending()"><app-icon name="send" />{{ sending() ? 'Sending…' : 'Send message' }}</button>
        </form>
      </div>
    </section>
  </main>

  <footer class="site">
    <div class="gold-rule" style="margin-bottom:2rem"></div>
    <div class="wrap">
      <span>© {{ year }} {{ d.profile?.name }}. All rights reserved.</span>
      <span><a routerLink="/register" class="link">Create your own portfolio</a> · <a [routerLink]="[]" fragment="about" class="link">Back to top ↑</a></span>
    </div>
  </footer>
  }`,
})
export class HomeComponent {
  private svc = inject(ApiService);
  theme = inject(ThemeService);
  data = signal<Portfolio | null>(null); error = signal<'' | 'notfound' | 'network'>('');
  private notify = inject(ToastService);
  private route = inject(ActivatedRoute); private seo = inject(SeoService); private username = '';
  menu = signal(false); sending = signal(false); cvBusy = signal(false);
  year = new Date().getFullYear();
  msg = { name: '', email: '', message: '' };

  firstName = computed(() => this.data()?.profile?.name?.split(' ')?.[0] ?? 'Portfolio');
  photo = computed(() => this.data()?.profile?.photo ?? '');
  initials = computed(() => {
    const n = (this.data()?.profile?.name ?? 'P').split(/\s+/).filter(Boolean);
    return ((n[0]?.[0] ?? 'P') + (n.length > 1 ? n[n.length - 1][0] : '')).toUpperCase();
  });
  skillCount = computed(() => (this.data()?.skills ?? []).reduce((n, g) => n + g.skills.length, 0));

  constructor() {
    this.route.paramMap.subscribe(p => {
      this.username = p.get('username') ?? ''; this.data.set(null); this.error.set('');
      this.svc.load(this.username).subscribe({
        next: d => {
          this.data.set(d);
          const p = d.profile, name = p?.name ?? 'Portfolio';
          const about = (p?.summary ?? '').replace(/\s+/g, ' ').slice(0, 155);
          this.seo.set({ title: `${name}${p?.title ? ' – ' + p.title : ''} | DevKen Portfolio`, description: about || `${name}'s professional portfolio: projects, skills and experience.`, path: `/u/${this.username}` });
        },
        error: e => { this.error.set(e.status === 404 ? 'notfound' : 'network'); this.seo.set({ title: 'Portfolio not found | DevKen Portfolio', description: 'This portfolio does not exist or is not public.', path: `/u/${this.username}`, index: false }); } });
    });
  }

  async cv(d: Portfolio) {
    this.cvBusy.set(true);
    try {
      const r = await downloadCv(d, { ...DEFAULT_CV_OPTIONS, includePhone: !!d.profile?.phone });
      this.notify.success('CV downloaded', 'Check your downloads folder.');
      if (r.photoMissing) this.notify.info('Photo not included', 'It could not be read from storage.');
    } catch { this.notify.error('Could not create the CV', 'Please try again.'); }
    finally { this.cvBusy.set(false); }
  }

  submit() {
    this.sending.set(true);
    this.svc.send(this.username, this.msg).subscribe({
      next: () => { this.notify.success('Message sent', 'Thanks! They will get back to you soon.'); this.msg = { name: '', email: '', message: '' }; this.sending.set(false); },
      error: e => { this.notify.error('Message not sent', errMsg(e, 'Something went wrong. Please try again.')); this.sending.set(false); } });
  }
}
