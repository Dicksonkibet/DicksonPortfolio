import { Component, DestroyRef, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { SeoService } from '../../core/seo.service';
import { ThemeService } from '../../core/theme.service';
import { IconComponent } from '../../shared/icon.component';

const FAQ = [
  { q: 'Is it really free?', a: 'Yes. Creating a portfolio is free while the platform is growing.' },
  { q: 'Do I need my own website or domain?', a: 'No. You get your own page at a link like this site\'s address followed by /u/your-name, ready to share on a CV, LinkedIn or WhatsApp.' },
  { q: 'I\'m a student with little experience. Is this for me?', a: 'Yes. Attachments, internships, class and personal projects, education and skills all count. The setup guide helps you present them well.' },
  { q: 'Can I download a CV?', a: 'Yes. A professional PDF CV is created from your portfolio in a Modern or Classic style, and you can download a fresh copy any time you update your details.' },
  { q: 'Who can see my phone number?', a: 'Only people you allow. Your phone number is private by default, and you choose whether it appears on your public page.' },
  { q: 'Can people contact me?', a: 'Yes. Your page has a contact form, and the messages arrive in your dashboard.' },
];

@Component({
  selector: 'app-landing', standalone: true, imports: [RouterLink, IconComponent],
  template: `
  <a class="skip" href="#main">Skip to content</a>
  <header class="nav">
    <div class="wrap nav-in">
      <a class="brand" routerLink="/"><span class="mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></a>
      <nav class="nav-links open lp-nav" aria-label="Main">
        <a href="#how">How it works</a><a href="#who">Who it's for</a><a href="#faq">FAQ</a>
        @if (auth.loggedIn()) { <a class="btn sm" routerLink="/admin">Open dashboard</a> }
        @else { <a routerLink="/login">Sign in</a><a class="btn sm" routerLink="/register">Get started</a> }
      </nav>
      <button class="icon-btn" (click)="theme.toggle()" aria-label="Toggle theme"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
    </div>
  </header>

  <main id="main" class="wrap">
    <!-- HERO -->
    <section class="lp-hero">
      <div>
        <span class="pill rise"><span class="dot"></span>Free while we're growing</span>
        <h1 class="serif rise" style="--d:.08s">Your work, <span class="gradient-text">one link</span>.</h1>
        <p class="lead rise" style="--d:.16s">Turn a scattered work history into one clean page. Add your experience, projects and skills, then share a single link, or a professional PDF CV, with employers and clients.</p>
        <div class="cta rise" style="--d:.24s">
          <a class="btn" routerLink="/register">Create your portfolio <app-icon name="arrow" /></a>
          <a class="btn ghost" routerLink="/u/dickson">See an example</a>
        </div>
        <ul class="trust rise" style="--d:.3s">
          <li><app-icon name="check" />Set up in minutes</li><li><app-icon name="check" />No website needed</li><li><app-icon name="check" />PDF CV included</li>
        </ul>
      </div>

      <!-- decorative preview of what you get -->
      <div class="mock rise" style="--d:.2s" aria-hidden="true">
        <div class="mock-bar"><i></i><i></i><i></i><span>yourname</span></div>
        <div class="mock-body">
          <div class="mock-head"><span class="mock-av">JD</span><div><b>Jane Doe</b><small>Full Stack Developer</small></div></div>
          <p>Builds reliable web apps end to end, from the database to the screen.</p>
          <div class="mock-chips"><span>C#</span><span>Angular</span><span>PostgreSQL</span><span>Docker</span></div>
          <div class="mock-row"><span class="mock-btn">Hire me</span><span class="mock-btn ghost">Download CV</span></div>
        </div>
      </div>
    </section>

    <!-- HOW IT WORKS -->
    <section class="block" id="how">
      <div class="sec-head reveal"><span class="eyebrow">How it works</span><h2>From blank page to shareable in three steps</h2></div>
      <ol class="steps">
        <li class="card hover reveal"><b class="num">1</b><h3>Create your account</h3><p class="muted">Pick a username and confirm your email. It takes under a minute.</p></li>
        <li class="card hover reveal"><b class="num">2</b><h3>Follow the setup guide</h3><p class="muted">A friendly step-by-step guide helps you add your story, work, education, skills and projects, with a progress score.</p></li>
        <li class="card hover reveal"><b class="num">3</b><h3>Share and get found</h3><p class="muted">Send your link, download a polished CV, and let visitors message you straight from your page.</p></li>
      </ol>
    </section>

    <!-- WHO IT'S FOR -->
    <section class="block" id="who">
      <div class="sec-head reveal"><span class="eyebrow">Who it's for</span><h2>Made for people who need to be found</h2></div>
      <div class="grid">
        <article class="card hover reveal"><h3><app-icon name="award" />Students &amp; graduates</h3><p class="muted">No website? No problem. Show attachments, projects and skills so recruiters see potential, not an empty page.</p></article>
        <article class="card hover reveal"><h3><app-icon name="bolt" />Freelancers &amp; creatives</h3><p class="muted">Put your best work in front of clients and let them contact you directly from your page.</p></article>
        <article class="card hover reveal"><h3><app-icon name="briefcase" />Professionals &amp; job seekers</h3><p class="muted">One link for your work history and a ready-to-send CV, always up to date.</p></article>
      </div>
    </section>

    <!-- FEATURES -->
    <section class="block">
      <div class="sec-head reveal"><span class="eyebrow">Everything included</span><h2>Simple, but complete</h2></div>
      <div class="grid feat">
        <article class="card reveal"><span class="ico"><app-icon name="check" /></span><h4>Guided setup</h4><p class="muted">Clear steps, helpful tips and a completeness score.</p></article>
        <article class="card reveal"><span class="ico"><app-icon name="file" /></span><h4>Professional CV</h4><p class="muted">Download a clean A4 PDF in two styles, any time.</p></article>
        <article class="card reveal"><span class="ico"><app-icon name="mail" /></span><h4>Contact form</h4><p class="muted">Messages from visitors land in your dashboard.</p></article>
        <article class="card reveal"><span class="ico"><app-icon name="user" /></span><h4>Your own link</h4><p class="muted">A memorable page you can put on a CV or social profile.</p></article>
        <article class="card reveal"><span class="ico"><app-icon name="shield" /></span><h4>You control privacy</h4><p class="muted">Your phone number stays private unless you choose to show it.</p></article>
        <article class="card reveal"><span class="ico"><app-icon name="sun" /></span><h4>Looks great anywhere</h4><p class="muted">Fast on phones, with light and dark themes.</p></article>
      </div>
    </section>

    <!-- FAQ -->
    <section class="block" id="faq">
      <div class="sec-head reveal"><span class="eyebrow">Questions</span><h2>Good to know</h2></div>
      <div class="faq">
        @for (f of faq; track f.q) { <details class="card"><summary>{{ f.q }}</summary><p class="muted">{{ f.a }}</p></details> }
      </div>
    </section>

    <!-- FINAL CTA -->
    <section class="cta-band card reveal">
      <h2 class="serif">Ready to share your work?</h2>
      <p class="muted">Create your portfolio today. It's free while we're growing.</p>
      <a class="btn" routerLink="/register">Create your portfolio <app-icon name="arrow" /></a>
    </section>
  </main>

  <footer class="site"><div class="gold-rule" style="margin-bottom:2rem"></div><div class="wrap"><span>© {{ year }} DevKen Portfolio</span><span><a routerLink="/login" class="link">Sign in</a> · <a routerLink="/register" class="link">Create account</a></span></div></footer>`,
})
export class LandingComponent {
  auth = inject(AuthService); theme = inject(ThemeService); year = new Date().getFullYear(); faq = FAQ;
  constructor() {
    const seo = inject(SeoService);
    seo.home();
    seo.jsonLd('ld-app', { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'DevKen Portfolio', applicationCategory: 'BusinessApplication', operatingSystem: 'Any',
      description: 'Create a professional portfolio page and downloadable CV, and share one link with employers and clients.', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } });
    seo.jsonLd('ld-faq', { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
    inject(DestroyRef).onDestroy(() => { seo.removeJsonLd('ld-app'); seo.removeJsonLd('ld-faq'); });
  }
}
