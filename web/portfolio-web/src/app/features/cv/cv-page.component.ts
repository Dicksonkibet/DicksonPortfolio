import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { completeness } from '../../core/completeness';
import { Portfolio } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';
import { CV_ACCENTS, CvOptions, DEFAULT_CV_OPTIONS, cvBlob, downloadCv } from './cv-pdf';

@Component({
  selector: 'app-cv-page', standalone: true, imports: [FormsModule, RouterLink, IconComponent],
  template: `
  <div class="topbar rise">
    <div><h1>My CV</h1><p>A professional PDF built from your portfolio. Update your details and download a fresh copy any time.</p></div>
    <button class="btn" (click)="download()" [disabled]="!data() || busy()"><app-icon name="download" />{{ busy() ? 'Preparing…' : 'Download PDF' }}</button>
  </div>

  <div class="cv-layout">
    <div class="rise" style="--d:.06s;display:grid;gap:1.2rem;align-content:start">
      <section class="card form">
        <h3>Style</h3>
        <div class="tpl-grid">
          <button type="button" class="tpl" [class.on]="o.template === 'modern'" (click)="set('template', 'modern')">
            <span class="tpl-art modern"><i [style.background]="o.accent"></i><b></b><b></b><b class="s"></b></span>Modern
          </button>
          <button type="button" class="tpl" [class.on]="o.template === 'classic'" (click)="set('template', 'classic')">
            <span class="tpl-art classic"><i></i><b></b><b></b><b class="s"></b></span>Classic
          </button>
        </div>
        @if (o.template === 'modern') {
          <div><span class="field-label">Accent colour</span>
            <div class="swatches">@for (a of accents; track a.hex) { <button type="button" class="sw" [class.on]="o.accent === a.hex" [style.background]="a.hex" [attr.aria-label]="a.name" (click)="set('accent', a.hex)"></button> }</div>
          </div>
        }
        <h3 style="margin-top:.4rem">Include</h3>
        <label class="check"><input type="checkbox" [(ngModel)]="o.includePhone" (ngModelChange)="changed()" name="ph"><span>Phone number</span></label>
        <label class="check"><input type="checkbox" [(ngModel)]="o.includeProjects" (ngModelChange)="changed()" name="pr"><span>Selected projects</span></label>
        <label class="check"><input type="checkbox" [(ngModel)]="o.includePhoto" (ngModelChange)="changed()" name="pt"><span>Profile photo <small>(many employers prefer CVs without one)</small></span></label>
      </section>

      @if (missing().length) {
        <section class="card">
          <h3>Make it stronger</h3>
          <p class="muted" style="margin:.3rem 0 .6rem;font-size:.9rem">Your CV is only as good as the details behind it. Still missing:</p>
          <ul class="ticks">@for (m of missing(); track m.key) { <li><a class="link" [routerLink]="['/admin/setup']" [queryParams]="{ step: m.step }">{{ m.label }}</a></li> }</ul>
        </section>
      }
    </div>

    <section class="card cv-preview rise" style="--d:.12s">
      @if (url(); as u) { <iframe [src]="u" title="CV preview"></iframe> }
      @else { <div class="skeleton" style="height:100%;min-height:420px"></div> }
      <p class="muted cv-note">The preview is shown on larger screens. On a phone, use <b>Download PDF</b>.</p>
    </section>
  </div>`,
})
export class CvPageComponent implements OnDestroy {
  private api = inject(ApiService); private toast = inject(ToastService); private san = inject(DomSanitizer);
  accents = CV_ACCENTS;
  o: CvOptions = this.saved();
  data = signal<Portfolio | null>(null); busy = signal(false); url = signal<SafeResourceUrl | null>(null);
  missing = computed(() => completeness(this.data()).checks.filter(c => !c.done).slice(0, 6));
  private raw?: string; private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.api.ownPortfolio().subscribe({ next: d => { this.data.set(d); this.preview(); }, error: () => this.toast.error('Could not load your portfolio', 'Please try again.') });
  }
  ngOnDestroy() { clearTimeout(this.timer); if (this.raw) URL.revokeObjectURL(this.raw); }

  private saved(): CvOptions {
    try { return { ...DEFAULT_CV_OPTIONS, ...JSON.parse(localStorage.getItem('cvOptions') ?? '{}') }; } catch { return { ...DEFAULT_CV_OPTIONS }; }
  }
  set<K extends keyof CvOptions>(k: K, v: CvOptions[K]) { this.o = { ...this.o, [k]: v }; this.changed(); }
  changed() {
    try { localStorage.setItem('cvOptions', JSON.stringify(this.o)); } catch { /* private mode */ }
    clearTimeout(this.timer); this.timer = setTimeout(() => this.preview(), 250);
  }

  async preview() {
    const d = this.data(); if (!d || window.innerWidth < 900) return;   // phones can't show a PDF inline
    try {
      const { blob } = await cvBlob(d, this.o);
      if (this.raw) URL.revokeObjectURL(this.raw);
      this.raw = URL.createObjectURL(blob);
      this.url.set(this.san.bypassSecurityTrustResourceUrl(this.raw + '#toolbar=0&navpanes=0'));
    } catch { this.toast.error('Preview failed', 'Please try again.'); }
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
