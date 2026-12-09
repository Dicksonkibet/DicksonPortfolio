import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Row } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { Resource } from './resources';

@Component({
  selector: 'app-resource-page',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="topbar rise">
      <div><h1>{{ res().title }}</h1><p>{{ res().subtitle }} · {{ rows().length }} item{{ rows().length === 1 ? '' : 's' }}</p></div>
      @if (!res().readOnly) { <button class="btn" (click)="add()"><app-icon name="plus" />Add new</button> }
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
                <td [class.msg]="c === 'message'">
                  @if (c === 'stack') { @for (t of tags(r, c); track t) { <span class="tag">{{ t }}</span> } }
                  @else { {{ cell(r, c) }} }
                </td>
              }
              @if (!res().readOnly) {
                <td class="actions">
                  <button type="button" class="icon-btn" (click)="edit(r)" aria-label="Edit"><app-icon name="edit" /></button>
                  <button type="button" class="icon-btn danger" (click)="del(r)" [disabled]="saving()" aria-label="Delete"><app-icon name="trash" /></button>
                </td>
              }
            </tr>
          } @empty {
            @if (!loading()) { <tr><td [attr.colspan]="res().columns.length + 1" class="empty">Nothing here yet.</td></tr> }
          }
        </tbody>
      </table>
    </div>

    @if (msg()) {
      <p class="toast status" [class.err]="isError()"><app-icon [name]="isError() ? 'alert' : 'check'" />{{ msg() }}</p>
    }

    @if (open() && !res().readOnly) {
      <div class="backdrop" (click)="reset()"></div>
      <form class="drawer form" (ngSubmit)="save()">
        <header>
          <h3>{{ editing() ? 'Edit item' : 'Add new' }}</h3>
          <button type="button" class="icon-btn" (click)="reset()" aria-label="Close"><app-icon name="x" /></button>
        </header>

        @for (f of res().fields; track f.key) {
          <label>
            <span>{{ f.label }} @if (f.hint) { <small>({{ f.hint }})</small> }</span>
            @switch (f.type) {
              @case ('textarea') { <textarea [name]="f.key" rows="5" [(ngModel)]="form[f.key]" [disabled]="saving()"></textarea> }
              @case ('number') { <input [name]="f.key" type="number" [(ngModel)]="form[f.key]" [disabled]="saving()"> }
              @default { <input [name]="f.key" type="text" [(ngModel)]="form[f.key]" [disabled]="saving()"> }
            }
          </label>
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

  res = signal<Resource>({ path: '', title: '', columns: [], fields: [] });
  rows = signal<Row[]>([]);
  editing = signal<Row | null>(null);
  msg = signal(''); isError = signal(false);
  saving = signal(false); loading = signal(false); open = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  form: Row = { id: 0 };

  constructor() {
    this.route.data.subscribe(data => {
      this.res.set(data as unknown as Resource);
      this.msg.set('');
      this.reset();
      this.rows.set([]);
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    this.api.list(this.res().path).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: rows => this.rows.set(rows),
      error: () => this.toast('Failed to load data.', true)
    });
  }

  add(): void { this.form = { id: 0 }; this.editing.set(null); this.open.set(true); }

  reset(): void { this.form = { id: 0 }; this.editing.set(null); this.open.set(false); }

  edit(row: Row): void { this.form = { ...row }; this.editing.set(row); this.open.set(true); }

  save(): void {
    if (this.saving()) return;
    const path = this.res().path;
    const current = this.editing();
    this.saving.set(true);
    this.msg.set('');

    const req = current ? this.api.update(path, current.id, this.form) : this.api.create(path, this.form);
    (req as any).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.onSaved(),
      error: () => this.toast('Save failed — check the values.', true)
    });
  }

  private onSaved(): void {
    this.toast('Saved successfully.');
    this.reset();
    this.load();
  }

  del(row: Row): void {
    if (this.saving()) return;
    if (!confirm('Delete this item?')) return;

    this.saving.set(true);
    this.msg.set('');
    this.api.remove(this.res().path, row.id)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => { this.toast('Deleted successfully.'); this.load(); },
        error: () => this.toast('Delete failed.', true)
      });
  }

  private toast(text: string, error = false): void {
    clearTimeout(this.timer);
    this.isError.set(error);
    this.msg.set(text);
    this.timer = setTimeout(() => this.msg.set(''), 4000);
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
