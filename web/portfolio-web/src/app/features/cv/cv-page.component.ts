import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { completeness } from '../../core/completeness';
import { Portfolio } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { CV_ACCENTS, CvOptions, DEFAULT_CV_OPTIONS, cvBlob, downloadCv } from './cv-pdf';

type BoolKey = { [K in keyof CvOptions]: CvOptions[K] extends boolean ? K : never }[keyof CvOptions];

@Component({
  selector: 'app-cv-page', standalone: true, imports: [RouterLink, IconComponent],
  template: `
  <div class="topbar rise">
    <div>
      <h1>My CV</h1>
      <p>A clean, professional PDF built from your portfolio. Pick a style, choose what to include, and download. Changes appear in the preview instantly.</p>
    </div>
    <div style="display:flex;gap:.6rem;flex-wrap:wrap;align-items:center">
      <button class="btn ghost" type="button" (click)="reset()">Reset</button>
      <button class="btn" (click)="download()" [disabled]="!data() || busy()"><app-icon name="download" />{{ busy() ? 'Preparing…' : 'Download PDF' }}</button>
    </div>
  </div>

  <div class="cv-layout">
    <div class="rise" style="--d:.06s;display:grid;gap:1.2rem;align-content:start">

      <section class="card form">
        <h3>1. Choose a style</h3>
        <div class="tpl-grid">
          <button type="button" class="tpl" [class.on]="o.template === 'modern'" [attr.aria-pressed]="o.template === 'modern'" (click)="set('template', 'modern')">
            <span class="tpl-art modern"><i [style.background]="o.accent"></i><b></b><b></b><b class="s"></b></span>
            Modern
            <small class="muted" style="display:block;font-weight:400">Colour accents, left-aligned</small>
          </button>
          <button type="button" class="tpl" [class.on]="o.template === 'classic'" [attr.aria-pressed]="o.template === 'classic'" (click)="set('template', 'classic')">
            <span class="tpl-art classic"><i></i><b></b><b></b><b class="s"></b></span>
            Classic
            <small class="muted" style="display:block;font-weight:400">Black and white, traditional</small>
          </button>
        </div>
        @if (o.template === 'modern') {
          <div>
            <span class="field-label">Accent colour: <b>{{ accentName() }}</b></span>
            <div class="swatches">@for (a of accents; track a.hex) { <button type="button" class="sw" [class.on]="o.accent === a.hex" [style.background]="a.hex" [attr.aria-label]="a.name" [attr.aria-pressed]="o.accent === a.hex" [title]="a.name" (click)="set('accent', a.hex)"></button> }</div>
          </div>
        }
        <label class="check"><input type="checkbox" [checked]="o.compact" (change)="toggle('compact', $any($event.target).checked)"><span>Compact layout <small>(fits more on each page)</small></span></label>
      </section>

      <section class="card form">
        <h3>2. Choose what to include</h3>
        @for (s of sections; track s.key) {
          <label class="check"><input type="checkbox" [checked]="o[s.key]" (change)="toggle(s.key, $any($event.target).checked)"><span>{{ s.label }}@if (s.hint) { <small> ({{ s.hint }})</small> }</span></label>
        }
      </section>

      <section class="card">
        <h3>3. Strengthen your CV</h3>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:.4rem 0 .35rem">
          <span class="muted" style="font-size:.9rem">Portfolio completeness</span><b>{{ score() }}%</b>
        </div>
        <div role="progressbar" [attr.aria-valuenow]="score()" aria-valuemin="0" aria-valuemax="100" style="height:8px;border-radius:99px;background:rgba(127,127,127,.2);overflow:hidden">
          <div [style.width.%]="score()" [style.background]="o.accent" style="height:100%;border-radius:99px;transition:width .3s"></div>
        </div>
        @if (missing().length) {
          <p class="muted" style="margin:.8rem 0 .5rem;font-size:.9rem">Your CV is only as good as the details behind it. Still missing:</p>
          <ul class="ticks">@for (m of missing(); track m.key) { <li><a class="link" [routerLink]="['/admin/setup']" [queryParams]="{ step: m.step }">{{ m.label }}</a></li> }</ul>
        } @else {
          <p class="muted" style="margin:.8rem 0 0;font-size:.9rem">Great work. Your portfolio has everything a CV needs.</p>
        }
      </section>
    </div>

    <section class="card cv-preview rise" style="--d:.12s">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.6rem">
        <b>Live preview</b>
        <span class="muted" style="font-size:.85rem" aria-live="polite">{{ updating() ? 'Updating…' : 'Up to date' }}</span>
      </div>
      @if (url(); as u) { <iframe [src]="u" title="CV preview"></iframe> }
      @else { <div class="skeleton" style="height:100%;min-height:420px"></div> }
      <p class="muted cv-note">The preview is shown on larger screens. On a phone, use <b>Download PDF</b>. Your choices are saved on this device.</p>
    </section>
  </div>`,
})
export class CvPageComponent implements OnDestroy {
  private api = inject(ApiService); private toast = inject(ToastService); private san = inject(DomSanitizer);
  accents = CV_ACCENTS;
  sections: { key: BoolKey; label: string; hint?: string }[] = [
    { key: 'includeSummary', label: 'Profile summary' },
    { key: 'includeExperience', label: 'Work experience' },
    { key: 'includeEducation', label: 'Education' },
    { key: 'includeSkills', label: 'Skills' },
    { key: 'includeProjects', label: 'Selected projects' },
    { key: 'includePhone', label: 'Phone number' },
    { key: 'includePhoto', label: 'Profile photo', hint: 'many employers prefer CVs without one' },
  ];
  o: CvOptions = this.saved();
  data = signal<Portfolio | null>(null); busy = signal(false); updating = signal(false); url = signal<SafeResourceUrl | null>(null);
  private checks = computed(() => completeness(this.data()).checks);
  missing = computed(() => this.checks().filter(c => !c.done).slice(0, 6));
  score = computed(() => { const c = this.checks(); return c.length ? Math.round(c.filter(x => x.done).length / c.length * 100) : 0; });
  accentName = () => this.accents.find(a => a.hex === this.o.accent)?.name ?? 'Custom';
  private raw?: string; private timer?: ReturnType<typeof setTimeout>; private run = 0;

  constructor() {
    this.api.ownPortfolio().subscribe({ next: d => { this.data.set(d); this.preview(); }, error: () => this.toast.error('Could not load your portfolio', 'Please try again.') });
  }
  ngOnDestroy() { clearTimeout(this.timer); if (this.raw) URL.revokeObjectURL(this.raw); }

  private saved(): CvOptions {
    try { return { ...DEFAULT_CV_OPTIONS, ...JSON.parse(localStorage.getItem('cvOptions') ?? '{}') }; } catch { return { ...DEFAULT_CV_OPTIONS }; }
  }
  set<K extends keyof CvOptions>(k: K, v: CvOptions[K]) { this.o = { ...this.o, [k]: v }; this.changed(); }
  toggle(k: BoolKey, v: boolean) { this.set(k, v); }
  reset() { this.o = { ...DEFAULT_CV_OPTIONS }; this.changed(); this.toast.info('Settings reset', 'Your CV options are back to the defaults.'); }
  changed() {
    try { localStorage.setItem('cvOptions', JSON.stringify(this.o)); } catch { /* private mode */ }
    this.updating.set(true);
    clearTimeout(this.timer); this.timer = setTimeout(() => this.preview(), 250);
  }

  async preview() {
    const d = this.data();
    if (!d || window.innerWidth < 900) { this.updating.set(false); return; }   // phones can't show a PDF inline
    const id = ++this.run;
    this.updating.set(true);
    try {
      const { blob } = await cvBlob(d, this.o);
      if (id !== this.run) return;                                              // a newer preview is already on its way
      if (this.raw) URL.revokeObjectURL(this.raw);
      this.raw = URL.createObjectURL(blob);
      this.url.set(this.san.bypassSecurityTrustResourceUrl(this.raw + '#toolbar=0&navpanes=0'));
    } catch { this.toast.error('Preview failed', 'Please try again.'); }
    finally { if (id === this.run) this.updating.set(false); }
  }

  async download() {
    const d = this.data(); if (!d) return;
    this.busy.set(true);
    try {
      const r = await downloadCv(d, this.o);
      this.toast.success('CV downloaded', 'Your PDF is ready in your downloads folder.');
      if (r.photoMissing) this.toast.info('Photo not included', 'Your photo storage did not allow reading it. Ask the administrator to allow cross-site (CORS) reads.');
    } catch { this.toast.error('Could not create the CV', 'Please try again.'); }
    finally { this.busy.set(false); }
  }
}