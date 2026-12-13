import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { SetupStep, completeness } from '../../core/completeness';
import { Portfolio, Row, errMsg } from '../../core/models';
import { AuthService } from '../../core/auth.service';
import { OptionsService } from '../../core/options.service';
import { ToastService } from '../../core/toast.service';
import { Field, FieldComponent } from '../../shared/field.component';
import { IconComponent } from '../../shared/icon.component';
import { PhotoUploaderComponent } from '../../shared/photo-uploader.component';
import { EDUCATION_FIELDS, EXPERIENCE_FIELDS, PROFILE_ABOUT, PROFILE_BASICS, PROFILE_CONTACT, PROJECT_FIELDS } from '../admin/resources';

type StepKey = SetupStep | 'finish';
const STEPS: { key: StepKey; title: string; heading: string; hint: string }[] = [
  { key: 'basics', title: 'You', heading: 'Let\'s start with the basics', hint: 'This is what people see first. A clear headline and photo make a big difference.' },
  { key: 'about', title: 'Summary', heading: 'Tell your story in a few sentences', hint: 'Who you are, what you do best, and what you\'re looking for next.' },
  { key: 'experience', title: 'Work', heading: 'Add your work experience', hint: 'Start with your most recent role. Include internships and attachments, they count.' },
  { key: 'education', title: 'Education', heading: 'Add your education', hint: 'Degrees, diplomas and certificates.' },
  { key: 'skills', title: 'Skills', heading: 'What are you good at?', hint: 'Pick a category, then type several skills at once, separated by commas.' },
  { key: 'projects', title: 'Projects', heading: 'Show your best work', hint: 'Projects prove your skills. Add a live link or repository if you have one.' },
  { key: 'contact', title: 'Contact', heading: 'How can people reach you?', hint: 'Choose what is public. Your phone number stays private unless you tick the box.' },
  { key: 'finish', title: 'Done', heading: 'You\'re all set', hint: 'Review your progress, then share your page or download your CV.' },
];
const LISTS: Record<string, { path: string; fields: Field[]; label: string; line: (r: Row) => string; sub: (r: Row) => string }> = {
  experience: { path: 'experience', fields: EXPERIENCE_FIELDS, label: 'experience', line: r => `${r['role']} · ${r['company']}`, sub: r => String(r['period'] ?? '') },
  education: { path: 'education', fields: EDUCATION_FIELDS, label: 'education', line: r => String(r['qualification']), sub: r => `${r['institution']}${r['period'] ? ' · ' + r['period'] : ''}` },
  projects: { path: 'projects', fields: PROJECT_FIELDS, label: 'project', line: r => String(r['title']), sub: r => String(r['category'] ?? '') },
};

@Component({
  selector: 'app-setup', standalone: true, imports: [FormsModule, RouterLink, IconComponent, FieldComponent, PhotoUploaderComponent],
  template: `
  <div class="topbar rise"><div><h1>Setup guide</h1><p>Fill in your portfolio step by step. You can leave and come back any time.</p></div></div>

  <div class="card wiz rise" style="--d:.05s">
    <div class="wiz-top">
      <div class="progress" role="progressbar" [attr.aria-valuenow]="score().percent" aria-valuemin="0" aria-valuemax="100"><i [style.width.%]="score().percent"></i></div>
      <span class="wiz-pct">{{ score().percent }}% complete</span>
    </div>
    <ol class="wiz-steps">
      @for (s of steps; track s.key; let i = $index) {
        <li><button type="button" [class.on]="i === step()" [class.done]="i < step()" (click)="go(i)"><b>{{ i < step() ? '✓' : i + 1 }}</b><span>{{ s.title }}</span></button></li>
      }
    </ol>

    <div class="wiz-body">
      <h2>{{ cur().heading }}</h2>
      <p class="muted" style="margin:.2rem 0 1.2rem">{{ cur().hint }}</p>

      @switch (cur().key) {
        @case ('basics') {
          <div class="form">
            <div class="field"><span class="field-label">Profile photo <small>(optional, but recommended)</small></span>
              <app-photo-uploader [url]="pform['photo'] ?? ''" (changed)="onPhoto($event)" /></div>
            @for (f of basics; track f.key) { <app-field [field]="f" [model]="pform" [options]="lists()" /> }
          </div>
        }
        @case ('about') {
          <div class="form">
            @for (f of about; track f.key) { <app-field [field]="f" [model]="pform" /> }
            <p class="muted" style="margin:0;font-size:.85rem">{{ summaryLen() }} characters · aim for 200-500. <b>Tip:</b> lead with what you do, then your strongest result.</p>
          </div>
        }
        @case ('contact') { <div class="form">@for (f of contact; track f.key) { <app-field [field]="f" [model]="pform" /> }</div> }
        @case ('skills') {
          <div class="form">
            <app-field [field]="skillCat" [model]="sdraft" [options]="lists()" />
            <label><span>Skills <small>(separate with commas or new lines)</small></span>
              <textarea rows="3" [(ngModel)]="skillText" name="st" placeholder="C#, ASP.NET Core, SQL Server"></textarea></label>
            <app-field [field]="skillLvl" [model]="sdraft" [options]="lists()" />
            <button type="button" class="btn" (click)="addSkills()" [disabled]="busy()"><app-icon name="plus" />Add skills</button>
          </div>
          @if (groups().length) {
            <div class="added">@for (g of groups(); track g.cat) {
              <div class="added-group"><b>{{ g.cat }}</b><div class="chips">@for (s of g.rows; track s.id) { <span class="chip-x">{{ s['name'] }}<button type="button" (click)="remove('skills', s)" aria-label="Remove">×</button></span> }</div></div>
            }</div>
          }
        }
        @case ('finish') {
          <div class="finish">
            <div class="ring" [style.--p]="score().percent"><b>{{ score().percent }}%</b></div>
            @if (missing().length) {
              <p style="margin:0 0 .6rem"><b>Almost there.</b> A few things would make your portfolio stronger:</p>
              <ul class="ticks">@for (m of missing(); track m.key) { <li><a class="link" href="javascript:void(0)" (click)="goKey(m.step)">{{ m.label }}</a></li> }</ul>
            } @else { <p style="margin:0"><b>Everything is filled in.</b> Great work!</p> }
            <div class="cta" style="margin-top:1.2rem">
              <a class="btn" [routerLink]="['/u', auth.user()?.username]"><app-icon name="external" />View my page</a>
              <a class="btn ghost" routerLink="/admin/cv"><app-icon name="download" />Download my CV</a>
              <a class="btn ghost" routerLink="/admin/dashboard">Go to dashboard</a>
            </div>
          </div>
        }
        @default {
          <!-- experience / education / projects -->
          @if (list(); as L) {
            @if (items()[L.path]?.length) {
              <div class="added">
                @for (r of items()[L.path]; track r.id) {
                  <div class="added-row"><div><b>{{ L.line(r) }}</b><span class="muted">{{ L.sub(r) }}</span></div>
                    <button type="button" class="icon-btn danger" (click)="remove(L.path, r)" aria-label="Remove"><app-icon name="trash" /></button></div>
                }
              </div>
            }
            <div class="form" [class.sep]="items()[L.path]?.length">
              <h3 style="margin:0">{{ items()[L.path]?.length ? 'Add another' : 'Add your first ' + L.label }}</h3>
              @for (f of L.fields; track f.key) { @if (f.key !== 'sortOrder') { <app-field [field]="f" [model]="draft" [options]="lists()" /> } }
              <button type="button" class="btn" (click)="addItem()" [disabled]="busy()"><app-icon name="plus" />Add {{ L.label }}</button>
            </div>
          }
        }
      }
    </div>

    <div class="wiz-nav">
      <button type="button" class="btn ghost" (click)="back()" [disabled]="step() === 0 || busy()">Back</button>
      @if (cur().key !== 'finish') {
        <button type="button" class="btn ghost" (click)="skip()" [disabled]="busy()">Skip for now</button>
        <button type="button" class="btn" (click)="next()" [disabled]="busy()">{{ busy() ? 'Saving…' : isProfileStep() ? 'Save & continue' : 'Continue' }} <app-icon name="arrow" /></button>
      }
    </div>
  </div>`,
})
export class SetupComponent {
  private api = inject(ApiService); private toast = inject(ToastService); private router = inject(Router);
  auth = inject(AuthService);
  lists = inject(OptionsService).lists;
  steps = STEPS; basics = PROFILE_BASICS; about = PROFILE_ABOUT; contact = PROFILE_CONTACT;
  skillCat: Field = { key: 'category', label: 'Category', type: 'select', options: 'skillCategories', other: true };
  skillLvl: Field = { key: 'level', label: 'Level (optional)', type: 'select', options: 'skillLevels' };

  step = signal(0); busy = signal(false);
  data = signal<Portfolio | null>(null);
  pform: Row = { id: 0 };
  draft: Row = { id: 0 };
  sdraft: Row = { id: 0 }; skillText = '';
  items = signal<Record<string, Row[]>>({ experience: [], education: [], projects: [], skills: [] });

  cur = computed(() => STEPS[this.step()]);
  score = computed(() => completeness(this.data()));
  missing = computed(() => this.score().checks.filter(c => !c.done));
  list = computed(() => LISTS[this.cur().key]);
  groups = computed(() => {
    const m = new Map<string, Row[]>();
    for (const s of this.items()['skills']) { const c = String(s['category']); (m.get(c) ?? m.set(c, []).get(c)!).push(s); }
    return [...m].map(([cat, rows]) => ({ cat, rows }));
  });
  isProfileStep() { return ['basics', 'about', 'contact'].includes(this.cur().key); }
  summaryLen() { return String(this.pform['summary'] ?? '').length; }

  constructor() {
    inject(OptionsService).load();
    const want = inject(ActivatedRoute).snapshot.queryParamMap.get('step');
    const i = STEPS.findIndex(s => s.key === want);
    this.load(i >= 0 ? i : null);
  }

  private load(jumpTo: number | null) {
    forkJoin({ profile: this.api.list('profile'), experience: this.api.list('experience'), education: this.api.list('education'), projects: this.api.list('projects'), skills: this.api.list('skills'), me: this.api.ownPortfolio() })
      .subscribe({
        next: r => {
          this.pform = { ...(r.profile[0] ?? { id: 0 }) };
          this.items.set({ experience: r.experience, education: r.education, projects: r.projects, skills: r.skills });
          this.data.set(r.me);
          // no explicit step: resume at the first thing that is still missing
          const first = r.me ? completeness(r.me).checks.find(c => !c.done)?.step : undefined;
          const resume = first ? STEPS.findIndex(s => s.key === first) : STEPS.length - 1;
          if (this.step() === 0) this.step.set(jumpTo ?? Math.max(0, resume));
        },
        error: e => this.toast.error('Could not load your portfolio', errMsg(e, 'Please refresh.')) });
  }
  private refresh() { this.api.ownPortfolio().subscribe(d => this.data.set(d)); }
  private reloadList(path: string) { this.api.list(path).subscribe(rows => { this.items.update(i => ({ ...i, [path]: rows })); this.refresh(); }); }

  goKey(k: StepKey) { this.go(STEPS.findIndex(s => s.key === k)); }
  go(i: number) { if (i < 0 || i >= STEPS.length || this.busy()) return; this.step.set(i); this.draft = { id: 0 }; window.scrollTo({ top: 0, behavior: 'smooth' }); }
  back() { this.go(this.step() - 1); }
  skip() { this.go(this.step() + 1); }

  async next() {
    const k = this.cur().key;
    if (this.isProfileStep()) { if (!this.saveProfile()) return; return; }
    if (k === 'skills' && this.skillText.trim()) { this.addSkills(true); return; }
    if (LISTS[k] && this.draftHasContent()) { this.addItem(true); return; }
    this.go(this.step() + 1);
  }

  private saveProfile(): boolean {
    if (!String(this.pform['name'] ?? '').trim()) { this.toast.error('Name needed', 'Please enter your full name.'); return false; }
    this.busy.set(true);
    this.api.update('profile', this.pform.id, this.pform).subscribe({
      next: () => { this.busy.set(false); this.toast.success('Saved', 'Your details were updated.'); this.refresh(); this.go(this.step() + 1); },
      error: e => { this.busy.set(false); this.toast.error('Not saved', errMsg(e, 'Please check the values.')); } });
    return true;
  }
  onPhoto(url: string) { this.pform = { ...this.pform, photo: url }; this.refresh(); }

  private draftHasContent() { return Object.entries(this.draft).some(([k, v]) => k !== 'id' && String(v ?? '').trim()); }

  addItem(thenNext = false) {
    const L = this.list(); if (!L) return;
    const missing = L.fields.find(f => f.required && !String(this.draft[f.key] ?? '').trim());
    if (missing) { this.toast.error('Almost', `Please fill in “${missing.label}”.`); return; }
    this.busy.set(true);
    this.api.create(L.path, this.draft).subscribe({
      next: () => { this.busy.set(false); this.toast.success(`${L.label[0].toUpperCase()}${L.label.slice(1)} added`, 'It now appears on your page.'); this.draft = { id: 0 }; this.reloadList(L.path); if (thenNext) this.go(this.step() + 1); },
      error: e => { this.busy.set(false); this.toast.error('Not added', errMsg(e, 'Please check the values.')); } });
  }

  addSkills(thenNext = false) {
    const cat = String(this.sdraft['category'] ?? '').trim();
    const names = [...new Set(this.skillText.split(/[,\n;]/).map(s => s.trim()).filter(Boolean))];
    if (!cat) { this.toast.error('Pick a category', 'Choose where these skills belong.'); return; }
    if (!names.length) { this.toast.error('No skills yet', 'Type one or more skills.'); return; }
    this.busy.set(true);
    forkJoin(names.map(name => this.api.create('skills', { category: cat, name, level: this.sdraft['level'] ?? '' }))).subscribe({
      next: () => { this.busy.set(false); this.toast.success(`${names.length} skill${names.length > 1 ? 's' : ''} added`, `Added under “${cat}”.`); this.skillText = ''; this.reloadList('skills'); if (thenNext) this.go(this.step() + 1); },
      error: e => { this.busy.set(false); this.toast.error('Some skills were not added', errMsg(e, 'You may have reached your limit.')); this.reloadList('skills'); } });
  }

  remove(path: string, r: Row) {
    this.api.remove(path, r.id).subscribe({ next: () => this.reloadList(path), error: e => this.toast.error('Could not remove', errMsg(e, 'Please try again.')) });
  }
}
