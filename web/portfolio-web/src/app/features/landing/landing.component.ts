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

  <!-- NAV -->
  <header class="lp-nav">
    <div class="container lp-nav-in">
      <a class="lp-brand" routerLink="/"><span class="lp-mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></a>
      <nav class="lp-links" aria-label="Main">
        <a href="#how">How it works</a><a href="#who">Who it's for</a><a href="#features">Features</a><a href="#faq">FAQ</a>
      </nav>
      <div class="lp-actions">
        @if (auth.loggedIn()) { <a class="lp-btn sm" routerLink="/admin">Open dashboard</a> }
        @else { <a class="lp-signin" routerLink="/login">Sign in</a><a class="lp-btn sm" routerLink="/register">Get started</a> }
        <button class="lp-icon" type="button" (click)="theme.toggle()" aria-label="Toggle theme"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /></button>
      </div>
    </div>
  </header>

  <main id="main">
    <!-- HERO -->
    <section class="lp-hero">
      <div class="container lp-hero-in">
        <div class="lp-hero-copy">
          <span class="lp-pill rise"><span class="lp-dot"></span>Free while we're growing</span>
          <h1 class="rise" style="--d:.08s">Your work, <span class="gradient-text">one link</span>.</h1>
          <p class="lp-lead rise" style="--d:.16s">Turn a scattered work history into one clean page. Add your experience, projects and skills, then share a single link, or a professional PDF CV, with employers and clients.</p>
          <div class="lp-cta rise" style="--d:.24s">
            <a class="lp-btn lg" routerLink="/register">Create your portfolio <app-icon name="arrow" /></a>
            <a class="lp-btn lg ghost" routerLink="/u/dickson">See an example</a>
          </div>
          <ul class="lp-trust rise" style="--d:.3s">
            <li><app-icon name="check" />Set up in minutes</li><li><app-icon name="check" />No website needed</li><li><app-icon name="check" />PDF CV included</li>
          </ul>
        </div>

        <!-- decorative preview of what you get -->
        <div class="lp-visual rise" style="--d:.2s" aria-hidden="true">
          <div class="lp-glow"></div>
          <div class="lp-mock">
            <div class="lp-mock-bar"><i></i><i></i><i></i><span>portfolio.devken.co.ke/u/yourname</span></div>
            <div class="lp-mock-body">
              <div class="lp-mock-head"><span class="lp-av">JD</span><div><b>Jane Doe</b><small>Full Stack Developer</small></div></div>
              <p>Builds reliable web apps end to end, from the database to the screen.</p>
              <div class="lp-chips"><span>C#</span><span>Angular</span><span>PostgreSQL</span><span>Docker</span></div>
              <div class="lp-mock-row"><span class="lp-mock-btn">Hire me</span><span class="lp-mock-btn ghost">Download CV</span></div>
            </div>
          </div>
          <div class="lp-float lp-float-a"><app-icon name="file" /><span><b>CV ready</b><small>Modern · PDF</small></span></div>
          <div class="lp-float lp-float-b"><app-icon name="mail" /><span><b>New message</b><small>From a recruiter</small></span></div>
        </div>
      </div>
    </section>

    <!-- HOW IT WORKS -->
    <section class="lp-block" id="how">
      <div class="container">
        <div class="lp-head reveal"><span class="lp-eyebrow">How it works</span><h2>From blank page to shareable in three steps</h2></div>
        <ol class="lp-steps">
          <li class="lp-card reveal"><b class="lp-num">1</b><h3>Create your account</h3><p>Pick a username and confirm your email. It takes under a minute.</p></li>
          <li class="lp-card reveal"><b class="lp-num">2</b><h3>Follow the setup guide</h3><p>A friendly step-by-step guide helps you add your story, work, education, skills and projects, with a progress score.</p></li>
          <li class="lp-card reveal"><b class="lp-num">3</b><h3>Share and get found</h3><p>Send your link, download a polished CV, and let visitors message you straight from your page.</p></li>
        </ol>
      </div>
    </section>

    <!-- WHO IT'S FOR -->
    <section class="lp-block" id="who">
      <div class="container">
        <div class="lp-head reveal"><span class="lp-eyebrow">Who it's for</span><h2>Made for people who need to be found</h2></div>
        <div class="lp-grid3">
          <article class="lp-card reveal"><span class="lp-ico"><app-icon name="award" /></span><h3>Students &amp; graduates</h3><p>No website? No problem. Show attachments, projects and skills so recruiters see potential, not an empty page.</p></article>
          <article class="lp-card reveal"><span class="lp-ico"><app-icon name="bolt" /></span><h3>Freelancers &amp; creatives</h3><p>Put your best work in front of clients and let them contact you directly from your page.</p></article>
          <article class="lp-card reveal"><span class="lp-ico"><app-icon name="briefcase" /></span><h3>Professionals &amp; job seekers</h3><p>One link for your work history and a ready-to-send CV, always up to date.</p></article>
        </div>
      </div>
    </section>

    <!-- FEATURES -->
    <section class="lp-block" id="features">
      <div class="container">
        <div class="lp-head reveal"><span class="lp-eyebrow">Everything included</span><h2>Simple, but complete</h2></div>
        <div class="lp-grid3">
          <article class="lp-card reveal"><span class="lp-ico"><app-icon name="check" /></span><h4>Guided setup</h4><p>Clear steps, helpful tips and a completeness score.</p></article>
          <article class="lp-card reveal"><span class="lp-ico"><app-icon name="file" /></span><h4>Professional CV</h4><p>Download a clean A4 PDF in two styles, any time.</p></article>
          <article class="lp-card reveal"><span class="lp-ico"><app-icon name="mail" /></span><h4>Contact form</h4><p>Messages from visitors land in your dashboard.</p></article>
          <article class="lp-card reveal"><span class="lp-ico"><app-icon name="user" /></span><h4>Your own link</h4><p>A memorable page you can put on a CV or social profile.</p></article>
          <article class="lp-card reveal"><span class="lp-ico"><app-icon name="shield" /></span><h4>You control privacy</h4><p>Your phone number stays private unless you choose to show it.</p></article>
          <article class="lp-card reveal"><span class="lp-ico"><app-icon name="sun" /></span><h4>Looks great anywhere</h4><p>Fast on phones, with light and dark themes.</p></article>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="lp-block" id="faq">
      <div class="container lp-narrow">
        <div class="lp-head reveal"><span class="lp-eyebrow">Questions</span><h2>Good to know</h2></div>
        <div class="lp-faq">
          @for (f of faq; track f.q) { <details class="reveal"><summary>{{ f.q }}</summary><p>{{ f.a }}</p></details> }
        </div>
      </div>
    </section>

    <!-- FINAL CTA -->
    <section class="container lp-final-wrap">
      <div class="lp-final reveal">
        <h2>Ready to share your work?</h2>
        <p>Create your portfolio today. It's free while we're growing.</p>
        <a class="lp-btn lg light" routerLink="/register">Create your portfolio <app-icon name="arrow" /></a>
      </div>
    </section>
  </main>

  <footer class="lp-footer">
    <div class="container lp-footer-in">
      <a class="lp-brand" routerLink="/"><span class="lp-mono">P</span><span>Portfolio<span class="gradient-text">.</span></span></a>
      <span class="lp-copy">© {{ year }} DevKen Portfolio</span>
      <span class="lp-flinks"><a routerLink="/login">Sign in</a><a routerLink="/register">Create account</a></span>
    </div>
  </footer>`,
  styles: [`
    :host { display: block; --lp-accent: #0f9d77; --lp-line: color-mix(in srgb, currentColor 13%, transparent); --lp-soft: color-mix(in srgb, currentColor 5%, transparent); --lp-muted: color-mix(in srgb, currentColor 65%, transparent); }
    a { text-decoration: none; color: inherit; }
    h1, h2, h3, h4, p, ul, ol { margin: 0; }
    ul, ol { padding: 0; list-style: none; }
    p { color: var(--lp-muted); line-height: 1.65; }

    /* buttons */
    .lp-btn { display: inline-flex; align-items: center; justify-content: center; gap: .5rem; padding: .65rem 1.2rem; border-radius: 999px; font-weight: 600; font-size: .95rem; background: var(--lp-accent); color: #fff; border: 1px solid transparent; cursor: pointer; transition: transform .15s, box-shadow .15s, background .15s; box-shadow: 0 6px 18px -8px var(--lp-accent); }
    .lp-btn:hover { transform: translateY(-1px); box-shadow: 0 10px 24px -8px var(--lp-accent); color: #fff; }
    .lp-btn.sm { padding: .5rem 1rem; font-size: .88rem; }
    .lp-btn.lg { padding: .85rem 1.6rem; font-size: 1rem; }
    .lp-btn.ghost { background: transparent; color: inherit; border-color: var(--lp-line); box-shadow: none; }
    .lp-btn.ghost:hover { background: var(--lp-soft); color: inherit; box-shadow: none; }
    .lp-btn.light { background: #fff; color: #0b3d2e; box-shadow: none; }
    .lp-btn.light:hover { color: #0b3d2e; box-shadow: 0 10px 30px -10px rgba(0,0,0,.5); }

    /* nav */
    .lp-nav { position: sticky; top: 0; z-index: 50; backdrop-filter: saturate(1.4) blur(14px); -webkit-backdrop-filter: saturate(1.4) blur(14px); background: color-mix(in srgb, var(--bg, Canvas) 78%, transparent); border-bottom: 1px solid var(--lp-line); }
    .lp-nav-in { display: flex; align-items: center; gap: 1.5rem; height: 66px; }
    .lp-brand { display: inline-flex; align-items: center; gap: .55rem; font-weight: 800; font-size: 1.1rem; letter-spacing: -.01em; }
    .lp-mono { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: var(--lp-accent); color: #fff; font-weight: 800; }
    .lp-links { display: flex; gap: 1.6rem; margin-left: auto; font-size: .93rem; font-weight: 500; }
    .lp-links a { color: var(--lp-muted); transition: color .15s; }
    .lp-links a:hover { color: inherit; }
    .lp-actions { display: flex; align-items: center; gap: .7rem; }
    .lp-signin { font-weight: 600; font-size: .93rem; padding: .4rem .6rem; }
    .lp-icon { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--lp-line); background: transparent; color: inherit; cursor: pointer; }
    .lp-icon:hover { background: var(--lp-soft); }

    /* hero */
    .lp-hero { position: relative; overflow: hidden; padding: clamp(2.5rem, 7vw, 6rem) 0 clamp(2.5rem, 6vw, 5rem); }
    .lp-hero::before { content: ""; position: absolute; inset: -20% -10% auto auto; width: 60vw; height: 60vw; max-width: 760px; max-height: 760px; background: radial-gradient(closest-side, color-mix(in srgb, var(--lp-accent) 28%, transparent), transparent); filter: blur(30px); pointer-events: none; }
    .lp-hero-in { position: relative; display: grid; grid-template-columns: 1.05fr .95fr; gap: 3rem; align-items: center; }
    .lp-pill { display: inline-flex; align-items: center; gap: .5rem; padding: .35rem .85rem; border: 1px solid var(--lp-line); border-radius: 999px; font-size: .82rem; font-weight: 600; background: var(--lp-soft); }
    .lp-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--lp-accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--lp-accent) 25%, transparent); }
    h1 { font-size: clamp(2.5rem, 6vw, 4.4rem); line-height: 1.04; letter-spacing: -.03em; font-weight: 800; margin: 1.1rem 0 1.1rem; }
    .lp-lead { font-size: clamp(1.02rem, 1.6vw, 1.2rem); max-width: 34rem; }
    .lp-cta { display: flex; flex-wrap: wrap; gap: .8rem; margin: 1.8rem 0 1.4rem; }
    .lp-trust { display: flex; flex-wrap: wrap; gap: .5rem 1.4rem; font-size: .9rem; color: var(--lp-muted); }
    .lp-trust li { display: inline-flex; align-items: center; gap: .4rem; }
    .lp-trust app-icon { color: var(--lp-accent); }

    /* hero visual */
    .lp-visual { position: relative; padding: 1.5rem 0; }
    .lp-glow { position: absolute; inset: 8% 6%; background: linear-gradient(135deg, var(--lp-accent), #4f46e5); opacity: .22; filter: blur(50px); border-radius: 40px; }
    .lp-mock { position: relative; border: 1px solid var(--lp-line); border-radius: 18px; background: var(--bg, Canvas); box-shadow: 0 30px 70px -30px rgba(0,0,0,.45); overflow: hidden; transform: rotate(1.5deg); }
    .lp-mock-bar { display: flex; align-items: center; gap: .4rem; padding: .7rem .9rem; border-bottom: 1px solid var(--lp-line); background: var(--lp-soft); }
    .lp-mock-bar i { width: 10px; height: 10px; border-radius: 50%; background: color-mix(in srgb, currentColor 22%, transparent); }
    .lp-mock-bar span { margin-left: .6rem; font-size: .72rem; color: var(--lp-muted); }
    .lp-mock-body { padding: 1.4rem; display: grid; gap: .9rem; }
    .lp-mock-head { display: flex; align-items: center; gap: .8rem; }
    .lp-mock-head b { display: block; }
    .lp-mock-head small { color: var(--lp-muted); }
    .lp-av { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; background: linear-gradient(135deg, var(--lp-accent), #4f46e5); color: #fff; font-weight: 700; }
    .lp-mock-body p { font-size: .9rem; }
    .lp-chips { display: flex; flex-wrap: wrap; gap: .4rem; }
    .lp-chips span { padding: .25rem .7rem; font-size: .76rem; font-weight: 600; border-radius: 999px; background: color-mix(in srgb, var(--lp-accent) 14%, transparent); color: var(--lp-accent); }
    .lp-mock-row { display: flex; gap: .6rem; }
    .lp-mock-btn { padding: .5rem 1rem; font-size: .8rem; font-weight: 600; border-radius: 999px; background: var(--lp-accent); color: #fff; }
    .lp-mock-btn.ghost { background: transparent; color: inherit; border: 1px solid var(--lp-line); }
    .lp-float { position: absolute; display: flex; align-items: center; gap: .7rem; padding: .7rem 1rem; border: 1px solid var(--lp-line); border-radius: 14px; background: var(--bg, Canvas); box-shadow: 0 18px 40px -18px rgba(0,0,0,.4); font-size: .85rem; animation: lp-bob 6s ease-in-out infinite; }
    .lp-float b { display: block; }
    .lp-float small { color: var(--lp-muted); }
    .lp-float app-icon { color: var(--lp-accent); }
    .lp-float-a { left: -4%; bottom: 8%; }
    .lp-float-b { right: -2%; top: 2%; animation-delay: -3s; }
    @keyframes lp-bob { 50% { transform: translateY(-8px); } }

    /* sections */
    .lp-block { padding: clamp(2.5rem, 6vw, 5rem) 0; }
    .lp-narrow { max-width: 820px; }
    .lp-head { text-align: center; max-width: 40rem; margin: 0 auto 2.6rem; }
    .lp-eyebrow { display: inline-block; font-size: .78rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--lp-accent); margin-bottom: .6rem; }
    h2 { font-size: clamp(1.7rem, 3.4vw, 2.5rem); line-height: 1.15; letter-spacing: -.02em; font-weight: 800; }
    .lp-grid3, .lp-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.2rem; }
    .lp-card { position: relative; padding: 1.6rem; border: 1px solid var(--lp-line); border-radius: 18px; background: var(--lp-soft); transition: transform .2s, border-color .2s, box-shadow .2s; }
    .lp-card:hover { transform: translateY(-4px); border-color: color-mix(in srgb, var(--lp-accent) 50%, transparent); box-shadow: 0 20px 40px -26px var(--lp-accent); }
    .lp-card h3, .lp-card h4 { font-size: 1.08rem; font-weight: 700; margin: .9rem 0 .4rem; }
    .lp-card p { font-size: .95rem; }
    .lp-ico { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: color-mix(in srgb, var(--lp-accent) 14%, transparent); color: var(--lp-accent); }
    .lp-num { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--lp-accent); color: #fff; font-size: 1.05rem; }

    /* faq */
    .lp-faq { display: grid; gap: .8rem; }
    .lp-faq details { border: 1px solid var(--lp-line); border-radius: 14px; background: var(--lp-soft); padding: 0 1.3rem; transition: border-color .2s; }
    .lp-faq details[open] { border-color: color-mix(in srgb, var(--lp-accent) 50%, transparent); }
    .lp-faq summary { cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1.1rem 0; font-weight: 600; }
    .lp-faq summary::-webkit-details-marker { display: none; }
    .lp-faq summary::after { content: "+"; font-size: 1.4rem; line-height: 1; color: var(--lp-accent); transition: transform .2s; }
    .lp-faq details[open] summary::after { transform: rotate(45deg); }
    .lp-faq details p { padding: 0 0 1.2rem; }

    /* final cta */
    .lp-final-wrap { padding-bottom: clamp(2.5rem, 6vw, 5rem); }
    .lp-final { text-align: center; padding: clamp(2.5rem, 6vw, 4.5rem) 1.5rem; border-radius: 28px; color: #fff; background: radial-gradient(circle at 20% 0%, rgba(255,255,255,.18), transparent 45%), linear-gradient(135deg, #0b6b52, var(--lp-accent) 55%, #4f46e5); display: grid; gap: 1rem; justify-items: center; }
    .lp-final p { color: rgba(255,255,255,.85); max-width: 32rem; }

    /* footer */
    .lp-footer { border-top: 1px solid var(--lp-line); padding: 2rem 0; }
    .lp-footer-in { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; }
    .lp-copy { color: var(--lp-muted); font-size: .88rem; }
    .lp-flinks { display: flex; gap: 1.4rem; font-size: .9rem; font-weight: 500; }
    .lp-flinks a { color: var(--lp-muted); }
    .lp-flinks a:hover { color: inherit; }

    /* responsive */
    @media (max-width: 991px) {
      .lp-links { display: none; }
      .lp-actions { margin-left: auto; }
      .lp-hero-in { grid-template-columns: 1fr; gap: 2.5rem; }
      .lp-visual { max-width: 460px; margin: 0 auto; width: 100%; }
    }
    @media (max-width: 767px) {
      .lp-grid3, .lp-steps { grid-template-columns: 1fr; }
      .lp-signin { display: none; }
      .lp-float-a { left: 0; } .lp-float-b { right: 0; }
      .lp-footer-in { flex-direction: column; text-align: center; }
    }
    @media (prefers-reduced-motion: reduce) { .lp-float { animation: none; } .lp-card, .lp-btn { transition: none; } }
  `],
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