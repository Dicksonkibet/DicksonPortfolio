
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Row } from '../../core/models';
import { Resource } from './resources';

@Component({
  selector: 'app-resource-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h3>{{ res().title }}</h3>

    @if (msg()) {
      <p class="status">{{ msg() }}</p>
    }

    <div class="tablewrap">
      <table>
        <thead>
          <tr>
            @for (c of res().columns; track c) {
              <th>{{ c }}</th>
            }
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          @for (r of rows(); track r.id) {
            <tr>
              @for (c of res().columns; track c) {
                <td>{{ cell(r, c) }}</td>
              }

              <td class="actions">
                @if (!res().readOnly) {
                  <button type="button" (click)="edit(r)">
                    Edit
                  </button>

                  <button
                    type="button"
                    class="danger"
                    (click)="del(r)"
                    [disabled]="saving()">
                    Delete
                  </button>
                }
              </td>
            </tr>
          } @empty {
            <tr>
              <td
                [attr.colspan]="res().columns.length + 1"
                class="muted">
                Nothing here yet.
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    @if (!res().readOnly) {
      <form class="card form" (ngSubmit)="save()">
        <h4>{{ editing() ? 'Edit item' : 'Add new' }}</h4>

        @for (f of res().fields; track f.key) {
          <label>
            {{ f.label }}

            @if (f.hint) {
              <small>({{ f.hint }})</small>
            }

            @switch (f.type) {
              @case ('textarea') {
                <textarea
                  [name]="f.key"
                  rows="4"
                  [(ngModel)]="form[f.key]"
                  [disabled]="saving()">
                </textarea>
              }

              @case ('number') {
                <input
                  [name]="f.key"
                  type="number"
                  [(ngModel)]="form[f.key]"
                  [disabled]="saving()">
              }

              @default {
                <input
                  [name]="f.key"
                  type="text"
                  [(ngModel)]="form[f.key]"
                  [disabled]="saving()">
              }
            }
          </label>
        }

        <div class="cta">
          <button
            type="submit"
            class="btn"
            [disabled]="saving()">
            {{ saving() ? 'Saving...' : editing() ? 'Update' : 'Create' }}
          </button>

          @if (editing()) {
            <button
              type="button"
              class="btn ghost"
              (click)="reset()"
              [disabled]="saving()">
              Cancel
            </button>
          }
        </div>
      </form>
    }
  `,
})
export class ResourcePageComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  res = signal<Resource>({
    path: '',
    title: '',
    columns: [],
    fields: []
  });

  rows = signal<Row[]>([]);
  editing = signal<Row | null>(null);
  msg = signal('');
  saving = signal(false);

  form: Row = { id: 0 };

  constructor() {
    this.route.data.subscribe(data => {
      this.res.set(data as unknown as Resource);
      this.msg.set('');
      this.reset();
      this.load();
    });
  }

  load(): void {
    const path = this.res().path;

    this.api.list(path).subscribe({
      next: rows => this.rows.set(rows),
      error: () => this.msg.set('Failed to load data.')
    });
  }

  reset(): void {
    this.form = { id: 0 };
    this.editing.set(null);
  }

  edit(row: Row): void {
    this.form = { ...row };
    this.editing.set(row);

    window.scrollTo({
      top: document.body.scrollHeight,
      behavior: 'smooth'
    });
  }

  save(): void {
    if (this.saving()) return;

    const path = this.res().path;
    const current = this.editing();

    this.saving.set(true);
    this.msg.set('');

    if (current) {
      this.api.update(path, current.id, this.form)
        .pipe(finalize(() => this.saving.set(false)))
        .subscribe({
          next: () => this.onSaved(),
          error: () => this.msg.set('Save failed — check the values.')
        });
    } else {
      this.api.create(path, this.form)
        .pipe(finalize(() => this.saving.set(false)))
        .subscribe({
          next: () => this.onSaved(),
          error: () => this.msg.set('Save failed — check the values.')
        });
    }
  }

  private onSaved(): void {
    this.msg.set('Saved successfully.');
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
        next: () => {
          this.msg.set('Deleted successfully.');
          this.load();
        },
        error: () => this.msg.set('Delete failed.')
      });
  }

  cell(row: Row, column: string): string {
    const value = row[column];

    if (value == null) return '';

    if (column === 'createdAt') {
      const date = new Date(value);

      return isNaN(date.getTime())
        ? String(value)
        : date.toLocaleString();
    }

    return String(value);
  }
}
