import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { StorageTestResult, errMsg } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-settings', standalone: true, imports: [FormsModule, IconComponent],
  template: `
  <div class="topbar rise"><div><h1>Settings</h1><p>Where photos are stored, and how users reach you.</p></div></div>

  <form class="card form rise" style="--d:.06s;margin-bottom:1.4rem" (ngSubmit)="save()">
    <h3>Photo storage</h3>
    <p class="muted" style="margin:0">Photo files are saved here; only their link is kept in the database. Changes apply to new uploads immediately.</p>
    <label>Provider
      <select name="provider" [(ngModel)]="f.provider">
        <option value="local">This server's disk (simple, for testing)</option>
        <option value="s3">S3-compatible bucket (Cloudflare R2, AWS S3, Backblaze B2, Wasabi, MinIO)</option>
      </select>
    </label>
    @if (f.provider === 'local') {
      <p class="err" style="margin:0">Files live on the API server. On Render's free plan the disk is wiped on every deploy and restart, so photos would disappear. Use a bucket in production.</p>
    } @else {
      <label>Endpoint <small>(e.g. https://&lt;account&gt;.r2.cloudflarestorage.com)</small><input name="endpoint" [(ngModel)]="f.endpoint" placeholder="https://…" autocapitalize="off" autocomplete="off"></label>
      <div class="grid2">
        <label>Bucket<input name="bucket" [(ngModel)]="f.bucket" autocapitalize="off" autocomplete="off"></label>
        <label>Region <small>(R2: auto)</small><input name="region" [(ngModel)]="f.region" autocapitalize="off" autocomplete="off"></label>
      </div>
      <label>Access key ID<input name="ak" [(ngModel)]="f.accessKeyId" autocapitalize="off" autocomplete="off"></label>
      <label>Secret access key <small>({{ hasSecret() ? 'saved — leave blank to keep it' : 'required' }})</small>
        <input name="sk" type="password" [(ngModel)]="f.secretAccessKey" [placeholder]="hasSecret() ? '••••••••••••' : ''" autocomplete="new-password"></label>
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
      <p><b>Cloudflare R2:</b> create a bucket, enable the public <code>r2.dev</code> URL (or connect a custom domain), then create an API token with Object Read &amp; Write. Endpoint is <code>https://&lt;ACCOUNT_ID&gt;.r2.cloudflarestorage.com</code>, region <code>auto</code>, public URL is the bucket's public address.</p>
      <p><b>AWS S3:</b> endpoint <code>https://s3.&lt;region&gt;.amazonaws.com</code>, region e.g. <code>us-east-1</code>, path-style off, public URL <code>https://&lt;bucket&gt;.s3.&lt;region&gt;.amazonaws.com</code>, and allow public reads on the bucket.</p>
      <p>Click <i>Save</i> first, then <i>Test connection</i> — it uploads, downloads and deletes a tiny file.</p>
    </details>
  </form>

  <form class="card form rise" style="--d:.12s;max-width:560px" (ngSubmit)="saveSite()">
    <h3>Support contact</h3>
    <label>Support email <small>(shown on the login and help pages)</small><input name="se" type="email" [(ngModel)]="supportEmail" placeholder="support@yourdomain.com"></label>
    <button class="btn" [disabled]="busy()">Save</button>
  </form>`,
})
export class SettingsComponent {
  private api = inject(ApiService); private notify = inject(ToastService);
  f = { provider: 'local', endpoint: '', region: 'auto', bucket: '', accessKeyId: '', secretAccessKey: '', publicBaseUrl: '', forcePathStyle: true, maxPhotoKb: 2048 };
  hasSecret = signal(false); busy = signal(false); testing = signal(false); result = signal<StorageTestResult | null>(null);
  supportEmail = '';
  constructor() {
    this.load();
    // The site/support email is public, so the public endpoint is enough to read it.
    this.api.site().subscribe({ next: s => this.supportEmail = s.supportEmail, error: () => {} });
  }
  load() {
    this.api.getStorage().subscribe({
      next: s => { this.f = { ...this.f, provider: s.provider, endpoint: s.endpoint, region: s.region, bucket: s.bucket, accessKeyId: s.accessKeyId, secretAccessKey: '', publicBaseUrl: s.publicBaseUrl, forcePathStyle: s.forcePathStyle, maxPhotoKb: s.maxPhotoKb }; this.hasSecret.set(s.hasSecret); },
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
  saveSite() {
    this.api.saveSite(this.supportEmail).subscribe({
      next: () => this.notify.success('Support contact saved'),
      error: e => this.notify.error('Not saved', errMsg(e, 'Please check the email.')) });
  }
}
