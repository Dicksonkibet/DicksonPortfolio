import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { SeoService } from '../../core/seo.service';
import { ThemeService } from '../../core/theme.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-landing', standalone: true, imports: [RouterLink, IconComponent],
  template: `
  <header class="nav">
    <div class="wrap nav-in">
      <a class="brand" routerLink="/"><span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></a>
      <nav class="nav-links open" style="position:static;display:flex;flex-direction:row;background:none;border:0;padding:0">
        @if (auth.loggedIn()) { <a class="btn sm" routerLink="/admin">Open dashboard</a> }
        @else { <a routerLink="/login">Sign in</a><a class="btn sm" routerLink="/register">Get started</a> }
      </nav>
      <button class="icon-btn" (click)="theme.toggle()" aria-label="Toggle theme"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
    </div>
  </header>
  <main class="wrap">
    <section class="hero" style="grid-template-columns:1fr">
      <div style="max-width:720px">
        <span class="pill rise"><span class="dot"></span>Free while we're growing</span>
        <h1 class="serif rise" style="--d:.08s">Your work, <span class="gradient-text">one link</span>.</h1>
        <p class="lead rise" style="--d:.16s">Create a professional portfolio in minutes. Add your projects, skills and experience, then share your personal page with employers and clients.</p>
        <div class="cta rise" style="--d:.24s">
          <a class="btn" routerLink="/register">Create your portfolio <app-icon name="arrow" /></a>
          <a class="btn ghost" routerLink="/u/dickson">See an example</a>
        </div>
      </div>
    </section>
    <section class="block">
      <div class="grid">
        <article class="card hover reveal"><h3><app-icon name="user" /> Your own page</h3><p class="muted">Pick a username and get a clean public page at <code>/u/your-name</code>.</p></article>
        <article class="card hover reveal"><h3><app-icon name="edit" /> Easy editing</h3><p class="muted">Update projects, experience, skills and your photo from a simple dashboard.</p></article>
        <article class="card hover reveal"><h3><app-icon name="mail" /> Get contacted</h3><p class="muted">Visitors can message you straight from your portfolio. You read them in your dashboard.</p></article>
      </div>
    </section>
  </main>
  <footer class="site"><div class="gold-rule" style="margin-bottom:2rem"></div><div class="wrap"><span>© {{ year }} Portfolio</span><a routerLink="/login" class="link">Sign in</a></div></footer>`,
})
export class LandingComponent { auth = inject(AuthService); theme = inject(ThemeService); year = new Date().getFullYear(); constructor() { inject(SeoService).home(); } }
