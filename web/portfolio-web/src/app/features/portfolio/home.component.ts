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
  <!-- NAV -->
  <header class="pf-nav">
    <div class="container pf-nav-in">
      <a class="pf-brand" [routerLink]="[]" fragment="about" (click)="menu.set(false)">
        <span class="pf-mono">@if (photo()) { <img [src]="photo()" alt=""> } @else { {{ initials() }} }</span>
        <span>{{ firstName() }}<span class="gradient-text">.</span></span>
      </a>
      <nav class="pf-links" [class.open]="menu()" (click)="menu.set(false)" aria-label="Sections">
        <a [routerLink]="[]" fragment="about">About</a><a [routerLink]="[]" fragment="experience">Experience</a><a [routerLink]="[]" fragment="projects">Projects</a>
        <a [routerLink]="[]" fragment="skills">Skills</a><a [routerLink]="[]" fragment="contact">Contact</a>
        <a class="pf-btn sm" [routerLink]="[]" fragment="contact">Hire me</a>
      </nav>
      <div class="pf-tools">
        <button class="pf-icon" type="button" (click)="theme.toggle()" aria-label="Toggle theme"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
        <button class="pf-icon pf-menu-btn" type="button" (click)="menu.set(!menu())" [attr.aria-expanded]="menu()" aria-label="Menu"><app-icon [name]="menu() ? 'x' : 'menu'" /></button>
      </div>
    </div>
  </header>

  @if (error() === 'notfound') {
    <div class="container"><div class="pf-notice">
      <h3>Portfolio not found</h3>
      <p>This page doesn't exist or isn't public.</p>
      <a class="pf-btn" routerLink="/">Back to home</a>
    </div></div>
  } @else if (error()) {
    <div class="container"><div class="pf-notice">
      <h3>Couldn't reach the server</h3>
      <p>Please check your connection and try again in a moment.</p>
    </div></div>
  } @else if (!data()) {
    <main class="container" style="padding-top:5rem">
      <div class="skeleton" style="height:2rem;width:12rem"></div>
      <div class="skeleton" style="height:5rem;width:70%;margin:1.2rem 0"></div>
      <div class="skeleton" style="height:8rem;width:55%"></div>
    </main>
  }

  @if (data(); as d) {
  <main>
    <!-- HERO -->
    <section class="pf-hero" id="about">
      <div class="container pf-hero-in">
        <div>
          <span class="pf-pill rise"><span class="pf-dot"></span>{{ d.profile?.availability || d.profile?.location || 'Available for opportunities' }}</span>
          <h1 class="rise" style="--d:.08s"><span class="gradient-text">{{ d.profile?.name }}</span></h1>
          <p class="pf-role rise" style="--d:.16s">{{ d.profile?.title }}</p>
          <p class="pf-lead rise" style="--d:.24s">{{ d.profile?.summary }}</p>
          <div class="pf-cta rise" style="--d:.32s">
            <a class="pf-btn lg" [routerLink]="[]" fragment="contact">Get in touch <app-icon name="arrow" /></a>
            <a class="pf-btn lg ghost" [routerLink]="[]" fragment="projects">View my work</a>
            @if (d.profile?.allowCv) { <button type="button" class="pf-btn lg ghost" (click)="cv(d)" [disabled]="cvBusy()"><app-icon name="download" />{{ cvBusy() ? 'Preparing…' : 'Download CV' }}</button> }
            @if (d.profile?.gitHub) { <a class="pf-icon lg" [href]="d.profile?.gitHub" target="_blank" rel="noopener" aria-label="GitHub"><app-icon name="github" /></a> }
            @if (d.profile?.linkedIn) { <a class="pf-icon lg" [href]="d.profile?.linkedIn" target="_blank" rel="noopener" aria-label="LinkedIn"><app-icon name="linkedin" /></a> }
          </div>
        </div>

        <aside class="pf-profile rise" style="--d:.2s" aria-label="Profile summary">
          <div class="pf-kicker">Professional Portfolio</div>
          <div class="pf-seal">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#19e3a6"/><stop offset="1" stop-color="#f6cf6b"/></linearGradient></defs>
              <circle cx="50" cy="50" r="47" fill="none" stroke="url(#sg)" stroke-width="2" stroke-dasharray="2 4.2"/>
              <circle cx="50" cy="50" r="41" fill="none" stroke="url(#sg)" stroke-width="1" opacity=".6"/>
            </svg>
            <div class="pf-core">@if (photo()) { <img [src]="photo()" [alt]="d.profile?.name ?? 'Profile photo'"> } @else { {{ initials() }} }</div>
          </div>
          <h3>{{ d.profile?.name }}</h3>
          <p class="pf-sub">{{ d.profile?.title }}</p>
          <span class="pf-verified"><app-icon name="shield" /> Verified profile</span>
          <div class="pf-stats">
            <div><b>{{ d.projects.length }}</b><span>Projects</span></div>
            <div><b>{{ d.experience.length }}</b><span>Roles</span></div>
            <div><b>{{ skillCount() }}</b><span>Skills</span></div>
          </div>
        </aside>
      </div>
    </section>

    <!-- EXPERIENCE -->
    <section class="pf-block" id="experience">
      <div class="container pf-narrow">
        <div class="pf-head reveal"><span class="pf-eyebrow">Career</span><h2>Experience</h2></div>
        <div class="pf-tl">
          @for (e of d.experience; track e.role + e.period) {
            <article class="pf-item reveal">
              <div class="pf-row">
                <div><h3>{{ e.role }}</h3><div class="pf-company">{{ e.company }}@if (e.employmentType) { <span> · {{ e.employmentType }}</span> }@if (e.location) { <span> · {{ e.location }}</span> }</div></div>
                <span class="pf-period">{{ e.period }}</span>
              </div>
              <ul class="pf-ticks">@for (h of e.highlights; track h) { <li>{{ h }}</li> }</ul>
            </article>
          }
        </div>
      </div>
    </section>

    <!-- EDUCATION -->
    @if (d.education.length) {
    <section class="pf-block" id="education">
      <div class="container pf-narrow">
        <div class="pf-head reveal"><span class="pf-eyebrow">Learning</span><h2>Education</h2></div>
        <div class="pf-tl">
          @for (e of d.education; track e.qualification + e.period) {
            <article class="pf-item reveal">
              <div class="pf-row">
                <div><h3>{{ e.qualification }}</h3><div class="pf-company">{{ e.institution }}</div></div>
                <span class="pf-period">{{ e.period }}</span>
              </div>
              @if (e.details.length) { <ul class="pf-ticks">@for (h of e.details; track h) { <li>{{ h }}</li> }</ul> }
            </article>
          }
        </div>
      </div>
    </section>
    }

    <!-- PROJECTS -->
    <section class="pf-block" id="projects">
      <div class="container">
        <div class="pf-head reveal"><span class="pf-eyebrow">Selected work</span><h2>Projects</h2></div>
        <div class="pf-grid">
          @for (p of d.projects; track p.title; let i = $index) {
            <article class="pf-card pf-project reveal">
              <div class="pf-top"><span class="pf-num">{{ (i + 1).toString().padStart(2, '0') }}</span>@if (p.category) { <span class="pf-cat">{{ p.category }}</span> }</div>
              <h3>{{ p.title }}</h3>
              <p>{{ p.summary }}</p>
              <div class="pf-chips">@for (s of p.stack; track s) { <span>{{ s }}</span> }</div>
              @if (p.liveUrl || p.repoUrl) {
                <div class="pf-links2">
                  @if (p.liveUrl) { <a [href]="p.liveUrl" target="_blank" rel="noopener">Live demo <app-icon name="external" /></a> }
                  @if (p.repoUrl) { <a [href]="p.repoUrl" target="_blank" rel="noopener"><app-icon name="github" /> Source</a> }
                </div>
              }
            </article>
          }
        </div>
      </div>
    </section>

    <!-- SKILLS -->
    <section class="pf-block" id="skills">
      <div class="container">
        <div class="pf-head reveal"><span class="pf-eyebrow">Toolkit</span><h2>Skills</h2></div>
        <div class="pf-grid">
          @for (g of d.skills; track g.category) {
            <article class="pf-card reveal">
              <h3 class="pf-skill-h"><span class="pf-ico"><app-icon name="award" /></span>{{ g.category }}</h3>
              <div class="pf-chips">@for (s of g.skills; track s.name) { <span [attr.title]="s.level || null">{{ s.name }}</span> }</div>
            </article>
          }
        </div>
      </div>
    </section>

    <!-- CONTACT -->
    <section class="pf-block" id="contact">
      <div class="container">
        <div class="pf-head reveal"><span class="pf-eyebrow">Contact</span><h2>Let's build something great</h2></div>
        <div class="pf-contact">
          <div class="pf-card reveal">
            <h3>Get in touch</h3>
            <p>Have a project or opportunity in mind? I'd love to hear about it.</p>
            <div class="pf-info">
              @if (d.profile?.email) { <a [href]="'mailto:' + d.profile?.email"><span class="pf-ico"><app-icon name="mail" /></span>{{ d.profile?.email }}</a> }
              @if (d.profile?.phone) { <a [href]="'tel:' + d.profile?.phone"><span class="pf-ico"><app-icon name="send" /></span>{{ d.profile?.phone }}</a> }
              @if (d.profile?.location) { <div><span class="pf-ico"><app-icon name="pin" /></span>{{ d.profile?.location }}</div> }
              @if (d.profile?.website) { <a [href]="d.profile?.website" target="_blank" rel="noopener"><span class="pf-ico"><app-icon name="external" /></span>Website</a> }
              @if (d.profile?.linkedIn) { <a [href]="d.profile?.linkedIn" target="_blank" rel="noopener"><span class="pf-ico"><app-icon name="linkedin" /></span>LinkedIn</a> }
              @if (d.profile?.gitHub) { <a [href]="d.profile?.gitHub" target="_blank" rel="noopener"><span class="pf-ico"><app-icon name="github" /></span>GitHub</a> }
            </div>
          </div>
          <form class="pf-card pf-form reveal" (ngSubmit)="submit()" #f="ngForm">
            <label>Your name<input name="name" [(ngModel)]="msg.name" required maxlength="100" autocomplete="name"></label>
            <label>Email<input name="email" type="email" [(ngModel)]="msg.email" required autocomplete="email"></label>
            <label>Message<textarea name="message" [(ngModel)]="msg.message" rows="5" required maxlength="2000"></textarea></label>
            <button class="pf-btn lg" [disabled]="f.invalid || sending()"><app-icon name="send" />{{ sending() ? 'Sending…' : 'Send message' }}</button>
          </form>
        </div>
      </div>
    </section>
  </main>

  <footer class="pf-footer">
    <div class="container pf-footer-in">
      <span>© {{ year }} {{ d.profile?.name }}. All rights reserved.</span>
      <span><a routerLink="/register">Create your own portfolio</a><a [routerLink]="[]" fragment="about">Back to top ↑</a></span>
    </div>
  </footer>
  }`,
  styles: [`
    :host { display: block; --pf-accent: #0f9d77; --pf-line: color-mix(in srgb, currentColor 13%, transparent); --pf-soft: color-mix(in srgb, currentColor 5%, transparent); --pf-muted: color-mix(in srgb, currentColor 65%, transparent); }
    a { text-decoration: none; color: inherit; }
    h1, h2, h3, p, ul { margin: 0; }
    ul { padding: 0; list-style: none; }
    p { color: var(--pf-muted); line-height: 1.65; }
    img { display: block; width: 100%; height: 100%; object-fit: cover; }

    /* buttons */
    .pf-btn { display: inline-flex; align-items: center; justify-content: center; gap: .5rem; padding: .65rem 1.2rem; border-radius: 999px; font-weight: 600; font-size: .93rem; background: var(--pf-accent); color: #fff; border: 1px solid transparent; cursor: pointer; transition: transform .15s, box-shadow .15s; box-shadow: 0 6px 18px -8px var(--pf-accent); }
    .pf-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 10px 24px -8px var(--pf-accent); color: #fff; }
    .pf-btn:disabled { opacity: .6; cursor: not-allowed; }
    .pf-btn.sm { padding: .5rem 1rem; font-size: .88rem; }
    .pf-btn.lg { padding: .8rem 1.5rem; font-size: .98rem; }
    .pf-btn.ghost { background: transparent; color: inherit; border-color: var(--pf-line); box-shadow: none; }
    .pf-btn.ghost:hover:not(:disabled) { background: var(--pf-soft); color: inherit; box-shadow: none; }
    .pf-icon { display: inline-grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--pf-line); background: transparent; color: inherit; cursor: pointer; transition: background .15s; }
    .pf-icon.lg { width: 46px; height: 46px; }
    .pf-icon:hover { background: var(--pf-soft); }

    /* nav */
    .pf-nav { position: sticky; top: 0; z-index: 50; backdrop-filter: saturate(1.4) blur(14px); -webkit-backdrop-filter: saturate(1.4) blur(14px); background: color-mix(in srgb, var(--bg, Canvas) 78%, transparent); border-bottom: 1px solid var(--pf-line); }
    .pf-nav-in { display: flex; align-items: center; gap: 1.5rem; height: 66px; }
    .pf-brand { display: inline-flex; align-items: center; gap: .6rem; font-weight: 800; font-size: 1.1rem; }
    .pf-mono { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; overflow: hidden; background: var(--pf-accent); color: #fff; font-size: .85rem; font-weight: 800; }
    .pf-links { display: flex; align-items: center; gap: 1.5rem; margin-left: auto; font-size: .93rem; font-weight: 500; }
    .pf-links a:not(.pf-btn) { color: var(--pf-muted); transition: color .15s; }
    .pf-links a:not(.pf-btn):hover { color: inherit; }
    .pf-tools { display: flex; gap: .5rem; }
    .pf-menu-btn { display: none; }

    /* hero */
    .pf-hero { position: relative; overflow: hidden; padding: clamp(2.5rem, 7vw, 6rem) 0 clamp(2rem, 5vw, 4rem); scroll-margin-top: 70px; }
    .pf-hero::before { content: ""; position: absolute; inset: -25% -10% auto auto; width: 60vw; height: 60vw; max-width: 760px; max-height: 760px; background: radial-gradient(closest-side, color-mix(in srgb, var(--pf-accent) 26%, transparent), transparent); filter: blur(30px); pointer-events: none; }
    .pf-hero-in { position: relative; display: grid; grid-template-columns: 1.15fr .85fr; gap: 3rem; align-items: center; }
    .pf-pill { display: inline-flex; align-items: center; gap: .5rem; padding: .35rem .85rem; border: 1px solid var(--pf-line); border-radius: 999px; font-size: .82rem; font-weight: 600; background: var(--pf-soft); }
    .pf-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--pf-accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--pf-accent) 25%, transparent); }
    h1 { font-size: clamp(2.4rem, 5.6vw, 4.2rem); line-height: 1.05; letter-spacing: -.03em; font-weight: 800; margin: 1.1rem 0 .5rem; }
    .pf-role { font-size: clamp(1.1rem, 2vw, 1.4rem); font-weight: 600; color: inherit; margin-bottom: 1rem; }
    .pf-lead { font-size: 1.05rem; max-width: 36rem; }
    .pf-cta { display: flex; flex-wrap: wrap; align-items: center; gap: .7rem; margin-top: 1.8rem; }

    /* profile card */
    .pf-profile { position: relative; text-align: center; padding: 2rem 1.6rem; border: 1px solid var(--pf-line); border-radius: 24px; background: linear-gradient(180deg, var(--pf-soft), transparent); box-shadow: 0 30px 70px -40px rgba(0,0,0,.5); }
    .pf-kicker { font-size: .72rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--pf-accent); }
    .pf-seal { position: relative; width: 148px; height: 148px; margin: 1.2rem auto; }
    .pf-seal svg { position: absolute; inset: 0; width: 100%; height: 100%; animation: pf-spin 40s linear infinite; }
    .pf-core { position: absolute; inset: 14px; display: grid; place-items: center; border-radius: 50%; overflow: hidden; background: linear-gradient(135deg, var(--pf-accent), #4f46e5); color: #fff; font-size: 2rem; font-weight: 800; }
    .pf-profile h3 { font-size: 1.3rem; font-weight: 800; }
    .pf-sub { font-size: .92rem; margin-top: .2rem; }
    .pf-verified { display: inline-flex; align-items: center; gap: .4rem; margin-top: .9rem; padding: .3rem .8rem; font-size: .78rem; font-weight: 600; border-radius: 999px; color: var(--pf-accent); background: color-mix(in srgb, var(--pf-accent) 12%, transparent); }
    .pf-stats { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 1.5rem; padding-top: 1.2rem; border-top: 1px solid var(--pf-line); }
    .pf-stats b { display: block; font-size: 1.5rem; font-weight: 800; }
    .pf-stats span { font-size: .78rem; color: var(--pf-muted); }
    @keyframes pf-spin { to { transform: rotate(360deg); } }

    /* sections */
    .pf-block { padding: clamp(2.2rem, 5vw, 4.2rem) 0; scroll-margin-top: 66px; }
    .pf-narrow { max-width: 860px; }
    .pf-head { margin-bottom: 2.2rem; }
    .pf-eyebrow { display: inline-block; font-size: .78rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--pf-accent); margin-bottom: .5rem; }
    h2 { font-size: clamp(1.7rem, 3.2vw, 2.4rem); line-height: 1.15; letter-spacing: -.02em; font-weight: 800; }

    /* timeline */
    .pf-tl { position: relative; display: grid; gap: 1.2rem; padding-left: 1.8rem; }
    .pf-tl::before { content: ""; position: absolute; left: 6px; top: 8px; bottom: 8px; width: 2px; background: var(--pf-line); }
    .pf-item { position: relative; padding: 1.4rem 1.5rem; border: 1px solid var(--pf-line); border-radius: 16px; background: var(--pf-soft); transition: border-color .2s, transform .2s; }
    .pf-item::before { content: ""; position: absolute; left: calc(-1.8rem + 1px); top: 1.7rem; width: 12px; height: 12px; border-radius: 50%; background: var(--pf-accent); box-shadow: 0 0 0 4px var(--bg, Canvas); }
    .pf-item:hover { border-color: color-mix(in srgb, var(--pf-accent) 50%, transparent); transform: translateX(3px); }
    .pf-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; }
    .pf-item h3 { font-size: 1.1rem; font-weight: 700; }
    .pf-company { margin-top: .2rem; font-weight: 600; color: var(--pf-accent); font-size: .93rem; }
    .pf-company span { color: var(--pf-muted); font-weight: 400; }
    .pf-period { font-size: .8rem; font-weight: 600; padding: .25rem .7rem; border: 1px solid var(--pf-line); border-radius: 999px; color: var(--pf-muted); white-space: nowrap; }
    .pf-ticks { margin-top: .9rem; display: grid; gap: .45rem; }
    .pf-ticks li { position: relative; padding-left: 1.3rem; font-size: .93rem; color: var(--pf-muted); line-height: 1.55; }
    .pf-ticks li::before { content: ""; position: absolute; left: 0; top: .55em; width: 7px; height: 7px; border-radius: 2px; background: var(--pf-accent); }

    /* cards */
    .pf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 1.2rem; }
    .pf-card { padding: 1.6rem; border: 1px solid var(--pf-line); border-radius: 18px; background: var(--pf-soft); transition: transform .2s, border-color .2s, box-shadow .2s; }
    .pf-card:hover { transform: translateY(-4px); border-color: color-mix(in srgb, var(--pf-accent) 50%, transparent); box-shadow: 0 20px 40px -26px var(--pf-accent); }
    .pf-card h3 { font-size: 1.1rem; font-weight: 700; }
    .pf-project { display: flex; flex-direction: column; gap: .8rem; }
    .pf-top { display: flex; justify-content: space-between; align-items: center; }
    .pf-num { font-size: 1.6rem; font-weight: 800; color: color-mix(in srgb, currentColor 22%, transparent); }
    .pf-cat { font-size: .74rem; font-weight: 700; padding: .25rem .7rem; border-radius: 999px; color: var(--pf-accent); background: color-mix(in srgb, var(--pf-accent) 12%, transparent); }
    .pf-project p { font-size: .94rem; flex: 1; }
    .pf-chips { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .9rem; }
    .pf-project .pf-chips { margin-top: 0; }
    .pf-chips span { padding: .25rem .7rem; font-size: .78rem; font-weight: 600; border: 1px solid var(--pf-line); border-radius: 999px; background: var(--pf-soft); }
    .pf-links2 { display: flex; gap: 1.2rem; padding-top: .9rem; border-top: 1px solid var(--pf-line); font-size: .9rem; font-weight: 600; }
    .pf-links2 a { display: inline-flex; align-items: center; gap: .4rem; color: var(--pf-accent); }
    .pf-links2 a:hover { text-decoration: underline; }
    .pf-skill-h { display: flex; align-items: center; gap: .7rem; }
    .pf-ico { display: inline-grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 11px; background: color-mix(in srgb, var(--pf-accent) 14%, transparent); color: var(--pf-accent); }

    /* contact */
    .pf-contact { display: grid; grid-template-columns: 1fr 1.1fr; gap: 1.2rem; align-items: start; }
    .pf-contact .pf-card:hover { transform: none; box-shadow: none; }
    .pf-card > p { margin-top: .5rem; }
    .pf-info { display: grid; gap: .5rem; margin-top: 1.4rem; }
    .pf-info a, .pf-info div { display: flex; align-items: center; gap: .8rem; padding: .5rem; margin: 0 -.5rem; border-radius: 12px; font-size: .94rem; word-break: break-word; transition: background .15s; }
    .pf-info a:hover { background: var(--pf-soft); }
    .pf-form { display: grid; gap: 1rem; }
    .pf-form label { display: grid; gap: .4rem; font-size: .88rem; font-weight: 600; }
    .pf-form input, .pf-form textarea { width: 100%; padding: .75rem .9rem; font: inherit; font-weight: 400; color: inherit; border: 1px solid var(--pf-line); border-radius: 12px; background: var(--bg, Canvas); transition: border-color .15s, box-shadow .15s; resize: vertical; }
    .pf-form input:focus, .pf-form textarea:focus { outline: none; border-color: var(--pf-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--pf-accent) 22%, transparent); }

    /* notice + footer */
    .pf-notice { max-width: 520px; margin: 5rem auto; text-align: center; display: grid; gap: .8rem; justify-items: center; padding: 2.4rem 1.6rem; border: 1px solid var(--pf-line); border-radius: 20px; background: var(--pf-soft); }
    .pf-footer { margin-top: 2rem; border-top: 1px solid var(--pf-line); padding: 2rem 0; font-size: .88rem; color: var(--pf-muted); }
    .pf-footer-in { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem; }
    .pf-footer-in span:last-child { display: flex; gap: 1.4rem; }
    .pf-footer a { font-weight: 600; color: inherit; }
    .pf-footer a:hover { color: var(--pf-accent); }

    /* responsive */
    @media (max-width: 991px) {
      .pf-hero-in { grid-template-columns: 1fr; }
      .pf-profile { max-width: 420px; width: 100%; margin: 0 auto; }
      .pf-contact { grid-template-columns: 1fr; }
    }
    @media (max-width: 767px) {
      .pf-menu-btn { display: inline-grid; }
      .pf-tools { margin-left: auto; }
      .pf-links { display: none; position: absolute; top: 66px; left: 0; right: 0; flex-direction: column; align-items: stretch; gap: .2rem; margin: 0; padding: 1rem 1.2rem 1.2rem; border-bottom: 1px solid var(--pf-line); background: var(--bg, Canvas); }
      .pf-links.open { display: flex; }
      .pf-links a:not(.pf-btn) { padding: .7rem .4rem; }
      .pf-links .pf-btn { margin-top: .5rem; }
      .pf-tl { padding-left: 1.4rem; }
      .pf-item::before { left: calc(-1.4rem + 1px); }
      .pf-footer-in { flex-direction: column; text-align: center; align-items: center; }
    }
    @media (prefers-reduced-motion: reduce) { .pf-seal svg { animation: none; } .pf-card, .pf-item, .pf-btn { transition: none; } }
  `],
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