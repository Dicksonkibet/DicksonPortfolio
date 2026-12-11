import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Row, errMsg } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { ToastService } from '../../core/toast.service';
import { imageToBlob } from '../../shared/image-utils';
import { Resource } from './resources';

@Component({
  selector: 'app-resource-page',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="topbar rise">
      <div><h1>{{ res().title }}</h1><p>{{ res().subtitle }} · {{ rows().length }} item{{ rows().length === 1 ? '' : 's' }}</p></div>
      @if (!res().readOnly && !(res().single && rows().length)) { <button class="btn" (click)="add()"><app-icon name="plus" />Add new</button> }
    </div>

    <div class="card tablewrap rise" style="--d:.08s">
      <table>
        <thead><tr>
          @for (c of res().columns; track c) { <th>{{ label(c) }}</th> }
          @if (!res().readOnly) { <th style="text-align:right">Actions</th> }
        </tr></thead>
        <tbody>
          @if (loading()) {
            <tr><td [attr.colspan]="res().columns.length + 1"><div class="skeleton" style="height:1.2rem;margin:.4rem 0"></div><div class="skeleton" style="height:1.2rem;margin:.4rem 0;width:70%"></div></td></tr>
          }
          @for (r of rows(); track r.id) {
            <tr>
              @for (c of res().columns; track c) {
                <td [class.msg]="c === 'message'" [attr.data-label]="label(c)">
                  @if (c === 'photo') {
                    @if (r[c]) { <img class="avatar" [src]="r[c]" alt=""> } @else { <span class="avatar empty"><app-icon name="user" /></span> }
                  }
                  @else if (c === 'stack') { @for (t of tags(r, c); track t) { <span class="tag">{{ t }}</span> } }
                  @else { {{ cell(r, c) }} }
                </td>
              }
              @if (!res().readOnly) {
                <td class="actions" data-label="">
                  <button type="button" class="icon-btn" (click)="edit(r)" aria-label="Edit"><app-icon name="edit" /></button>
                  @if (!res().single) { <button type="button" class="icon-btn danger" (click)="del(r)" [disabled]="saving()" aria-label="Delete"><app-icon name="trash" /></button> }
                </td>
              }
            </tr>
          } @empty {
            @if (!loading()) { <tr><td [attr.colspan]="res().columns.length + 1" class="empty">Nothing here yet.</td></tr> }
          }
        </tbody>
      </table>
    </div>

    @if (open() && !res().readOnly) {
      <div class="backdrop" (click)="reset()"></div>
      <form class="drawer form" (ngSubmit)="save()">
        <header>
          <h3>{{ editing() ? 'Edit item' : 'Add new' }}</h3>
          <button type="button" class="icon-btn" (click)="reset()" aria-label="Close"><app-icon name="x" /></button>
        </header>

        @for (f of res().fields; track f.key) {
          @if (f.type === 'image') {
            <div class="field">
              <span class="field-label">{{ f.label }} @if (f.hint) { <small>({{ f.hint }})</small> }</span>
              <div class="uploader">
                @if (preview()[f.key]) { <img class="avatar xl" [src]="preview()[f.key]" alt="Preview"> }
                @else { <span class="avatar xl empty"><app-icon name="user" /></span> }
                <div class="uploader-actions">
                  <label class="btn ghost sm" style="cursor:pointer">
                    <app-icon name="plus" />{{ uploading() ? 'Uploading…' : preview()[f.key] ? 'Change photo' : 'Upload photo' }}
                    <input type="file" accept="image/*" hidden (change)="pickImage(f.key, $event)" [disabled]="saving() || uploading()">
                  </label>
                  @if (preview()[f.key] && !uploading()) { <button type="button" class="btn ghost sm" (click)="clearImage(f.key)"><app-icon name="trash" />Remove</button> }
                </div>
              </div>
            </div>
          } @else {
            <label>
              <span>{{ f.label }} @if (f.hint) { <small>({{ f.hint }})</small> }</span>
              @switch (f.type) {
                @case ('textarea') { <textarea [name]="f.key" rows="5" [(ngModel)]="form[f.key]" [disabled]="saving()"></textarea> }
                @case ('number') { <input [name]="f.key" type="number" [(ngModel)]="form[f.key]" [disabled]="saving()"> }
                @default { <input [name]="f.key" type="text" [(ngModel)]="form[f.key]" [disabled]="saving()"> }
              }
            </label>
          }
        }

        <div class="cta">
          <button type="submit" class="btn" [disabled]="saving()">{{ saving() ? 'Saving…' : editing() ? 'Update' : 'Create' }}</button>
          <button type="button" class="btn ghost" (click)="reset()" [disabled]="saving()">Cancel</button>
        </div>
      </form>
    }
  `,
})
export class ResourcePageComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly notify = inject(ToastService);

  res = signal<Resource>({ path: '', title: '', columns: [], fields: [] });
  rows = signal<Row[]>([]);
  editing = signal<Row | null>(null);
  uploading = signal(false);
  saving = signal(false); loading = signal(false); open = signal(false);

  form: Row = { id: 0 };
  preview = signal<Record<string, string>>({});

  constructor() {
    this.route.data.subscribe(data => {
      this.res.set(data as unknown as Resource);
      this.reset();
      this.rows.set([]);
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    this.api.list(this.res().path).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: rows => this.rows.set(rows),
      error: e => this.toast(errMsg(e, 'Failed to load data.'), true)
    });
  }

  add(): void { this.form = { id: 0 }; this.editing.set(null); this.syncPreview(); this.open.set(true); }

  reset(): void { this.form = { id: 0 }; this.editing.set(null); this.syncPreview(); this.open.set(false); }

  edit(row: Row): void { this.form = { ...row }; this.editing.set(row); this.syncPreview(); this.open.set(true); }

  private syncPreview(): void {
    const p: Record<string, string> = {};
    for (const f of this.res().fields) if (f.type === 'image') p[f.key] = this.form[f.key] ?? '';
    this.preview.set(p);
  }

  async pickImage(key: string, ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    let blob: Blob;
    try { blob = await imageToBlob(file); }
    catch (e) { this.toast((e as Error).message || 'Could not read that image.', true); return; }
    // The photo is uploaded straight away; the server stores the file in the configured storage and keeps only its link.
    this.uploading.set(true);
    this.api.uploadPhoto(blob).pipe(finalize(() => this.uploading.set(false))).subscribe({
      next: r => { this.form[key] = r.url; this.syncPreview(); this.notify.success('Photo updated', 'Your new photo is live on your page.'); this.load(); },
      error: e => this.toast(errMsg(e, 'Photo upload failed.'), true)
    });
  }

  clearImage(key: string): void {
    this.api.deletePhoto().subscribe({
      next: () => { this.form[key] = ''; this.syncPreview(); this.notify.success('Photo removed'); this.load(); },
      error: e => this.toast(errMsg(e, 'Could not remove the photo.'), true)
    });
  }

  save(): void {
    if (this.saving()) return;
    const path = this.res().path;
    const current = this.editing();
    this.saving.set(true);

    const req = current ? this.api.update(path, current.id, this.form) : this.api.create(path, this.form);
    (req as any).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.onSaved(),
      error: (e: unknown) => this.toast(errMsg(e, 'Save failed — check the values.'), true)
    });
  }

  private onSaved(): void {
    this.notify.success(this.editing() ? 'Changes saved' : 'Added successfully', 'Your public page is up to date.');
    this.reset();
    this.load();
  }

  del(row: Row): void {
    if (this.saving()) return;
    if (!confirm('Delete this item?')) return;

    this.saving.set(true);
    this.api.remove(this.res().path, row.id)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => { this.notify.success('Deleted', 'The item was removed from your portfolio.'); this.load(); },
        error: e => this.toast(errMsg(e, 'Delete failed.'), true)
      });
  }

  private toast(text: string, error = false): void {
    if (error) this.notify.error('Something went wrong', text); else this.notify.success(text);
  }

  label(c: string): string { return c.replace(/([A-Z])/g, ' $1'); }

  tags(row: Row, column: string): string[] {
    const v = row[column];
    const list = Array.isArray(v) ? v : String(v ?? '').split(',');
    return list.map(x => String(x).trim()).filter(Boolean);
  }

  cell(row: Row, column: string): string {
    const value = row[column];
    if (value == null) return '';
    if (column === 'createdAt') {
      const date = new Date(value);
      return isNaN(date.getTime()) ? String(value) : date.toLocaleString();
    }
    return String(value);
  }
}
