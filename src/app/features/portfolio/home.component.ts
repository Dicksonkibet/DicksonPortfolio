import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Portfolio } from '../../core/models';

@Component({
  selector: 'app-home', standalone: true, imports: [FormsModule],
  template: `
  <header class="nav"><strong>{{ data()?.profile?.name?.split(' ')?.[0] ?? 'Portfolio' }}<span>.</span></strong>
    <nav><a href="#about">About</a><a href="#experience">Experience</a><a href="#projects">Projects</a><a href="#skills">Skills</a><a href="#contact">Contact</a>
    <button (click)="toggle()" aria-label="Toggle theme">{{ dark() ? '☀' : '☾' }}</button></nav></header>

  @if (error()) { <p class="wrap err">Couldn't reach the API. Start it with <code>dotnet run --project Portfolio.Api</code>.</p> }
  @if (data(); as d) {
  <main class="wrap">
    <section class="hero" id="about">
      <p class="tag">{{ d.profile?.location }}</p>
      <h1>{{ d.profile?.name }}</h1>
      <h2>{{ d.profile?.title }}</h2>
      <p class="lead">{{ d.profile?.summary }}</p>
      <div class="cta"><a class="btn" href="#contact">Get in touch</a><a class="btn ghost" [href]="d.profile?.linkedIn" target="_blank" rel="noopener">LinkedIn</a></div>
    </section>

    <section id="experience"><h3>Experience</h3>
      @for (e of d.experience; track e.role + e.period) {
        <article class="card"><div class="row"><h4>{{ e.role }} · {{ e.company }}</h4><small>{{ e.period }}</small></div>
          <ul>@for (h of e.highlights; track h) { <li>{{ h }}</li> }</ul></article> }
    </section>

    <section id="projects"><h3>Projects</h3><div class="grid">
      @for (p of d.projects; track p.title) {
        <article class="card"><h4>{{ p.title }}</h4><p>{{ p.summary }}</p>
          <div class="chips">@for (s of p.stack; track s) { <span>{{ s }}</span> }</div>
          @if (p.liveUrl) { <a class="link" [href]="p.liveUrl" target="_blank" rel="noopener">Live demo →</a> }</article> }</div>
    </section>

    <section id="skills"><h3>Skills</h3><div class="grid">
      @for (g of d.skills; track g.category) {
        <article class="card"><h4>{{ g.category }}</h4><div class="chips">@for (s of g.skills; track s) { <span>{{ s }}</span> }</div></article> }</div>
    </section>

    <section id="contact"><h3>Contact</h3>
      <form class="card form" (ngSubmit)="submit()" #f="ngForm">
        <input name="name" [(ngModel)]="msg.name" placeholder="Your name" required maxlength="100">
        <input name="email" type="email" [(ngModel)]="msg.email" placeholder="Email" required>
        <textarea name="message" [(ngModel)]="msg.message" rows="5" placeholder="Message" required maxlength="2000"></textarea>
        <button class="btn" [disabled]="f.invalid || sending()">{{ sending() ? 'Sending…' : 'Send message' }}</button>
        @if (status()) { <p class="status">{{ status() }}</p> }
      </form>
      <p class="muted">Or email <a [href]="'mailto:' + d.profile?.email">{{ d.profile?.email }}</a></p>
    </section>
  </main>
  <footer>© {{ year }} {{ d.profile?.name }}</footer> }`,
})
export class HomeComponent {
  private svc = inject(ApiService);
  data = signal<Portfolio | null>(null); error = signal(false); dark = signal(true);
  sending = signal(false); status = signal(''); year = new Date().getFullYear();
  msg = { name: '', email: '', message: '' };
  constructor() {
    const saved = localStorage.getItem('theme'); if (saved) this.dark.set(saved === 'dark'); this.apply();
    this.svc.load().subscribe({ next: d => this.data.set(d), error: () => this.error.set(true) });
  }
  toggle() { this.dark.update(v => !v); localStorage.setItem('theme', this.dark() ? 'dark' : 'light'); this.apply(); }
  private apply() { document.documentElement.dataset['theme'] = this.dark() ? 'dark' : 'light'; }
  submit() {
    this.sending.set(true); this.status.set('');
    this.svc.send(this.msg).subscribe({
      next: () => { this.status.set('Thanks! Your message was sent.'); this.msg = { name: '', email: '', message: '' }; this.sending.set(false); },
      error: e => { this.status.set(e.error?.error ?? 'Something went wrong.'); this.sending.set(false); } });
  }
}
