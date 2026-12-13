import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Row, errMsg } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { ToastService } from '../../core/toast.service';
import { OptionsService } from '../../core/options.service';
import { FieldComponent } from '../../shared/field.component';
import { PhotoUploaderComponent } from '../../shared/photo-uploader.component';
import { Resource } from './resources';

@Component({
  selector: 'app-resource-page',
  standalone: true,
  imports: [FormsModule, IconComponent, FieldComponent, PhotoUploaderComponent],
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
              <span class="field-label">{{ f.label }}</span>
              <app-photo-uploader [url]="form[f.key] ?? ''" [disabled]="saving()" (changed)="onPhoto(f.key, $event)" />
            </div>
          } @else { <app-field [field]="f" [model]="form" [options]="lists()" [disabled]="saving()" /> }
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
  saving = signal(false); loading = signal(false); open = signal(false);

  form: Row = { id: 0 };
  lists = inject(OptionsService).lists;

  constructor() {
    inject(OptionsService).load();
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

  add(): void { this.form = { id: 0 }; this.editing.set(null); this.open.set(true); }

  reset(): void { this.form = { id: 0 }; this.editing.set(null); this.open.set(false); }

  edit(row: Row): void { this.form = { ...row }; this.editing.set(row); this.open.set(true); }

  /** The photo is saved by the uploader itself; just reflect the new link and refresh the table. */
  onPhoto(key: string, url: string): void { this.form = { ...this.form, [key]: url }; this.load(); }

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
