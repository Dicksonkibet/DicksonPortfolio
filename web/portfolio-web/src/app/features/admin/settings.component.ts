import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { EmailSettings, OptionSuggestion, StorageTestResult, errMsg } from '../../core/models';
import { OptionsService } from '../../core/options.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

const LIST_META: { key: string; title: string; hint: string }[] = [
  { key: 'professions', title: 'Fields of work', hint: 'Shown on the profile form ("Field of work").' },
  { key: 'availability', title: 'Open to', hint: 'What kind of work someone is open to.' },
  { key: 'skillCategories', title: 'Skill categories', hint: 'Groups skills on the portfolio page and CV.' },
  { key: 'skillLevels', title: 'Skill levels', hint: 'Optional level for each skill.' },
  { key: 'projectCategories', title: 'Project types', hint: 'The kind of project.' },
  { key: 'employmentTypes', title: 'Employment types', hint: 'Full-time, internship, freelance...' },
];

@Component({
  selector: 'app-settings', standalone: true, imports: [FormsModule, IconComponent],
  template: `
  <div class="topbar rise"><div><h1>Settings</h1><p>Photo storage, email, dropdown lists and support contact.</p></div></div>

  <!-- ============ PHOTO STORAGE ============ -->
  <form class="card form rise" style="--d:.04s;margin-bottom:1.4rem" (ngSubmit)="save()">
    <h3>Photo storage</h3>
    <p class="muted" style="margin:0">Photo files are saved here; only their link is kept in the database. Changes apply to new uploads immediately.</p>
    <label>Provider
      <select name="provider" [(ngModel)]="f.provider">
        <option value="local">This server's disk (simple, for testing)</option>
        <option value="cloudinary">Cloudinary (easiest, free tier, optimised delivery)</option>
        <option value="s3">S3-compatible bucket (Cloudflare R2, AWS S3, Backblaze B2, Wasabi, MinIO)</option>
      </select>
    </label>
    @if (f.provider === 'local') {
      <p class="err" style="margin:0">Files live on the API server. On Render's free plan the disk is wiped on every deploy and restart, so photos would disappear. Use Cloudinary or a bucket in production.</p>
    } @else if (f.provider === 'cloudinary') {
      <label>Cloud name <small>(shown at the top of your Cloudinary dashboard)</small><input name="cn" [(ngModel)]="f.cloudName" autocapitalize="off" autocomplete="off"></label>
      <label>API key<input name="ak" [(ngModel)]="f.accessKeyId" autocapitalize="off" autocomplete="off"></label>
      <label>API secret <small>({{ hasSecret() ? 'saved — leave blank to keep it' : 'required' }})</small>
        <input name="sk" type="password" [(ngModel)]="f.secretAccessKey" [placeholder]="hasSecret() ? '••••••••••••' : ''" autocomplete="new-password"></label>
    } @else {
      <label>Endpoint <small>(e.g. https://&lt;account&gt;.r2.cloudflarestorage.com)</small><input name="endpoint" [(ngModel)]="f.endpoint" placeholder="https://…" autocapitalize="off" autocomplete="off"></label>
      <div class="grid2">
        <label>Bucket<input name="bucket" [(ngModel)]="f.bucket" autocapitalize="off" autocomplete="off"></label>
        <label>Region <small>(R2: auto)</small><input name="region" [(ngModel)]="f.region" autocapitalize="off" autocomplete="off"></label>
      </div>
      <label>Access key ID<input name="ak2" [(ngModel)]="f.accessKeyId" autocapitalize="off" autocomplete="off"></label>
      <label>Secret access key <small>({{ hasSecret() ? 'saved — leave blank to keep it' : 'required' }})</small>
        <input name="sk2" type="password" [(ngModel)]="f.secretAccessKey" [placeholder]="hasSecret() ? '••••••••••••' : ''" autocomplete="new-password"></label>
      <label>Public base URL <small>(where browsers download files, e.g. https://pub-xxxx.r2.dev or your own domain)</small><input name="pub" [(ngModel)]="f.publicBaseUrl" placeholder="https://…" autocapitalize="off" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="ps" [(ngModel)]="f.forcePathStyle"><span>Path-style URLs <small>(keep on for R2, B2 and MinIO; turn off for AWS S3)</small></span></label>
    }
    <label>Max photo size (KB)<input name="max" type="number" min="100" max="10240" [(ngModel)]="f.maxPhotoKb"></label>
    <div class="cta">
      <button class="btn" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save storage settings' }}</button>
      <button type="button" class="btn ghost" (click)="test()" [disabled]="busy() || testing()"><app-icon name="bolt" />{{ testing() ? 'Testing…' : 'Test connection' }}</button>
    </div>
    @if (result(); as r) { <p [class]="r.ok ? 'status' : 'err'"><app-icon [name]="r.ok ? 'check' : 'alert'" />{{ r.message }}</p> }
    <details class="muted"><summary>Setup tips</summary>
      <p><b>Cloudinary:</b> sign up free, open the Dashboard, copy the <i>Cloud name</i>, then Settings → API Keys for the key and secret. No public URL or CORS setup needed.</p>
      <p><b>Cloudflare R2:</b> create a bucket, enable the public <code>r2.dev</code> URL (or a custom domain) and an API token with Object Read &amp; Write. Endpoint <code>https://&lt;ACCOUNT_ID&gt;.r2.cloudflarestorage.com</code>, region <code>auto</code>. To include photos in CVs, add a CORS rule allowing GET from your site.</p>
      <p><b>AWS S3:</b> endpoint <code>https://s3.&lt;region&gt;.amazonaws.com</code>, region e.g. <code>us-east-1</code>, path-style off, public URL <code>https://&lt;bucket&gt;.s3.&lt;region&gt;.amazonaws.com</code>, public reads allowed.</p>
      <p>Click <i>Save</i> first, then <i>Test connection</i>: it uploads, downloads and deletes a tiny file.</p>
    </details>
  </form>

  <!-- ============ EMAIL ============ -->
  <form class="card form rise" style="--d:.08s;margin-bottom:1.4rem" (ngSubmit)="saveEmail()">
    <h3>Email (Brevo)</h3>
    @if (em().configured) { <p class="status" style="margin:0"><app-icon name="check" />Active. New accounts must confirm their email, and password-reset links work.</p> }
    @else { <p class="err" style="margin:0">Not set up yet. Until it is, new accounts are activated immediately and "forgot password" is unavailable.</p> }
    <label>Brevo API key <small>({{ em().hasApiKey ? 'saved — leave blank to keep it' : 'required' }})</small>
      <input name="bk" type="password" [(ngModel)]="ef.apiKey" [placeholder]="em().hasApiKey ? '••••••••••••' : 'xkeysib-…'" autocomplete="new-password"></label>
    <div class="grid2">
      <label>Sender email <small>(must be a verified sender in Brevo)</small><input name="fe" type="email" [(ngModel)]="ef.fromEmail" placeholder="no-reply@yourdomain.com"></label>
      <label>Sender name<input name="fn" [(ngModel)]="ef.fromName" placeholder="DevKen Portfolio"></label>
    </div>
    <label>Website URL <small>(used in email links)</small><input name="su" [(ngModel)]="ef.siteUrl" placeholder="https://portfolio.devken.co.ke" autocapitalize="off"></label>
    <div class="cta"><button class="btn" [disabled]="busy()">Save email settings</button></div>
    <div class="grid2" style="align-items:end">
      <label>Send a test email to<input name="te" type="email" [(ngModel)]="testTo" placeholder="you@example.com"></label>
      <button type="button" class="btn ghost" (click)="testEmail()" [disabled]="busy() || testingEmail()"><app-icon name="send" />{{ testingEmail() ? 'Sending…' : 'Send test email' }}</button>
    </div>
    @if (emailResult(); as r) { <p [class]="r.ok ? 'status' : 'err'"><app-icon [name]="r.ok ? 'check' : 'alert'" />{{ r.message }}</p> }
    <details class="muted"><summary>Setup tips</summary>
      <p>In Brevo: create an account, go to <i>SMTP &amp; API → API keys</i> and create a key, then add and verify your sender (ideally authenticate your domain with SPF/DKIM so emails don't land in spam). Save, then press <i>Send test email</i>.</p>
      <p>You can also set <code>Brevo__ApiKey</code>, <code>Email__FromEmail</code>, <code>Email__FromName</code> and <code>App__BaseUrl</code> as environment variables; values saved here take priority.</p>
    </details>
  </form>

  <!-- ============ DROPDOWN LISTS ============ -->
  <form class="card form rise" style="--d:.12s;margin-bottom:1.4rem" (ngSubmit)="saveLists()">
    <h3>Dropdown lists</h3>
    <p class="muted" style="margin:0">These are the choices people pick from in their profile, skills, projects and experience. They can always choose <b>Other</b> and describe it. One option per line. Custom entries people type are listed below each list: click one to promote it.</p>
    <div class="lists">
      @for (m of meta; track m.key) {
        <div class="list-card">
          <div class="list-head"><b>{{ m.title }}</b><button type="button" class="btn ghost sm" (click)="resetList(m.key)" title="Use the built-in defaults">Reset</button></div>
          <small class="muted">{{ m.hint }}</small>
          <textarea [name]="'l_' + m.key" rows="7" [(ngModel)]="text[m.key]"></textarea>
          @if (sugg()[m.key]?.length) {
            <div class="sugg"><span class="muted">Typed by users:</span>
              @for (s of sugg()[m.key]; track s.value) { <button type="button" class="chip-add" (click)="promote(m.key, s.value)">+ {{ s.value }} <i>{{ s.count }}</i></button> }
            </div>
          }
        </div>
      }
    </div>
    <div class="cta"><button class="btn" [disabled]="busy()">Save lists</button></div>
  </form>

  <!-- ============ SUPPORT CONTACT ============ -->
  <form class="card form rise" style="--d:.16s;max-width:560px" (ngSubmit)="saveSite()">
    <h3>Support contact</h3>
    <label>Support email <small>(shown on the login and help pages)</small><input name="se" type="email" [(ngModel)]="supportEmail" placeholder="support@yourdomain.com"></label>
    <button class="btn" [disabled]="busy()">Save</button>
  </form>`,
})
export class SettingsComponent {
  private api = inject(ApiService); private notify = inject(ToastService); private options = inject(OptionsService);
  private me = inject(AuthService).user;
  meta = LIST_META;
  f = { provider: 'local', endpoint: '', region: 'auto', bucket: '', cloudName: '', accessKeyId: '', secretAccessKey: '', publicBaseUrl: '', forcePathStyle: true, maxPhotoKb: 2048 };
  hasSecret = signal(false); busy = signal(false); testing = signal(false); result = signal<StorageTestResult | null>(null);
  supportEmail = '';
  em = signal<EmailSettings>({ fromEmail: '', fromName: '', siteUrl: '', hasApiKey: false, configured: false });
  ef = { apiKey: '', fromEmail: '', fromName: '', siteUrl: '' };
  testTo = this.me()?.email ?? ''; testingEmail = signal(false); emailResult = signal<StorageTestResult | null>(null);
  text: Record<string, string> = {};
  sugg = signal<Record<string, OptionSuggestion[]>>({});

  constructor() {
    this.load(); this.loadEmail(); this.loadLists();
    this.api.site().subscribe({ next: s => this.supportEmail = s.supportEmail, error: () => {} });
  }

  // ---- storage ----
  load() {
    this.api.getStorage().subscribe({
      next: s => { this.f = { ...this.f, provider: s.provider, endpoint: s.endpoint, region: s.region, bucket: s.bucket, cloudName: s.cloudName, accessKeyId: s.accessKeyId, secretAccessKey: '', publicBaseUrl: s.publicBaseUrl, forcePathStyle: s.forcePathStyle, maxPhotoKb: s.maxPhotoKb }; this.hasSecret.set(s.hasSecret); },
      error: e => this.notify.error('Could not load settings', errMsg(e, 'Please try again.')) });
  }
  save() {
    this.busy.set(true); this.result.set(null);
    this.api.saveStorage(this.f).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => { this.notify.success('Storage settings saved', 'New uploads will use this storage. Run a connection test to be sure.'); this.load(); },
      error: e => this.notify.error('Not saved', errMsg(e, 'Please check the values.')) });
  }
  test() {
    this.testing.set(true); this.result.set(null);
    this.api.testStorage().pipe(finalize(() => this.testing.set(false))).subscribe({
      next: r => { this.result.set(r); r.ok ? this.notify.success('Storage works', r.message) : this.notify.error('Storage test failed', r.message); },
      error: e => this.notify.error('Test failed', errMsg(e, 'Could not run the test.')) });
  }

  // ---- email ----
  loadEmail() {
    this.api.getEmail().subscribe({ next: e => { this.em.set(e); this.ef = { apiKey: '', fromEmail: e.fromEmail, fromName: e.fromName, siteUrl: e.siteUrl }; }, error: () => {} });
  }
  saveEmail() {
    this.busy.set(true); this.emailResult.set(null);
    this.api.saveEmail(this.ef).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => { this.notify.success('Email settings saved', 'Send a test email to confirm they work.'); this.loadEmail(); },
      error: e => this.notify.error('Not saved', errMsg(e, 'Please check the values.')) });
  }
  testEmail() {
    this.testingEmail.set(true); this.emailResult.set(null);
    this.api.testEmail(this.testTo).pipe(finalize(() => this.testingEmail.set(false))).subscribe({
      next: r => { this.emailResult.set(r); r.ok ? this.notify.success('Email sent', r.message) : this.notify.error('Email failed', r.message); },
      error: e => this.notify.error('Test failed', errMsg(e, 'Could not send the test.')) });
  }

  // ---- dropdown lists ----
  loadLists() {
    this.api.getOptions().subscribe({ next: l => { this.text = Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.join('\n')])); }, error: () => {} });
    this.api.optionSuggestions().subscribe({ next: s => this.sugg.set(s), error: () => {} });
  }
  private toLists() { return Object.fromEntries(Object.entries(this.text).map(([k, v]) => [k, v.split('\n').map(x => x.trim()).filter(Boolean)])); }
  saveLists() {
    this.busy.set(true);
    this.api.saveOptions(this.toLists()).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => { this.notify.success('Lists saved', 'Everyone sees the new choices straight away.'); this.options.load(true); this.loadLists(); },
      error: e => this.notify.error('Not saved', errMsg(e, 'Please check the lists.')) });
  }
  resetList(key: string) {
    this.api.saveOptions({ ...this.toLists(), [key]: [] }).subscribe({
      next: () => { this.notify.success('Reset to defaults'); this.options.load(true); this.loadLists(); },
      error: e => this.notify.error('Could not reset', errMsg(e, 'Please try again.')) });
  }
  promote(key: string, value: string) {
    const lines = (this.text[key] ?? '').split('\n').map(x => x.trim()).filter(Boolean);
    if (!lines.some(l => l.toLowerCase() === value.toLowerCase())) this.text = { ...this.text, [key]: [...lines, value].join('\n') };
    this.notify.info('Added to the list', 'Press "Save lists" to publish it.', 3000);
  }

  // ---- support contact ----
  saveSite() {
    this.api.saveSite(this.supportEmail).subscribe({
      next: () => this.notify.success('Support contact saved'),
      error: e => this.notify.error('Not saved', errMsg(e, 'Please check the email.')) });
  }
}
