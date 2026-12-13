import { Component, computed, effect, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OptionLists, Row } from '../core/models';

export interface Field {
  key: string; label: string;
  type?: 'text' | 'textarea' | 'number' | 'image' | 'select' | 'checkbox';
  hint?: string; placeholder?: string;
  /** select: name of the admin-managed list in /api/options */
  options?: string;
  /** select: offer "Other (describe)" so people are never stuck with the list */
  other?: boolean;
  required?: boolean; rows?: number;
}

/**
 * One form control that edits model[field.key]. Selects come from the superadmin's lists; with `other`,
 * choosing "Other" reveals a box to describe it, and anything not in the list is kept as that custom text.
 */
@Component({
  selector: 'app-field', standalone: true, imports: [FormsModule],
  template: `
  @switch (field().type) {
    @case ('checkbox') {
      <label class="check"><input type="checkbox" [ngModelOptions]="{ standalone: true }" [ngModel]="!!model()[field().key]" (ngModelChange)="set($event)" [disabled]="disabled()">
        <span>{{ field().label }} @if (field().hint) { <small>{{ field().hint }}</small> }</span></label>
    }
    @default {
      <label>
        <span>{{ field().label }} @if (field().required) { <b class="req">*</b> } @if (field().hint) { <small>({{ field().hint }})</small> }</span>
        @switch (field().type) {
          @case ('textarea') { <textarea [ngModelOptions]="{ standalone: true }" [rows]="field().rows ?? 5" [ngModel]="text()" (ngModelChange)="set($event)" [disabled]="disabled()" [placeholder]="field().placeholder ?? ''"></textarea> }
          @case ('number') { <input type="number" [ngModelOptions]="{ standalone: true }" [ngModel]="model()[field().key]" (ngModelChange)="set($event)" [disabled]="disabled()"> }
          @case ('select') {
            <select [ngModelOptions]="{ standalone: true }" [ngModel]="selectValue()" (ngModelChange)="pick($event)" [disabled]="disabled()">
              <option value="">Select…</option>
              @for (o of list(); track o) { <option [value]="o">{{ o }}</option> }
              @if (field().other) { <option value="__other">Other (describe)…</option> }
            </select>
            @if (isOther()) { <input class="other-input" type="text" maxlength="100" [ngModelOptions]="{ standalone: true }" [ngModel]="text()" (ngModelChange)="set($event)" [disabled]="disabled()" placeholder="Describe it in a few words…"> }
          }
          @default { <input type="text" [ngModelOptions]="{ standalone: true }" [ngModel]="text()" (ngModelChange)="set($event)" [disabled]="disabled()" [placeholder]="field().placeholder ?? ''" autocomplete="off"> }
        }
      </label>
    }
  }`,
})
export class FieldComponent {
  field = input.required<Field>();
  model = input.required<Row>();
  options = input<OptionLists>({});
  disabled = input(false);

  private otherMode = signal(false);
  list = computed(() => this.options()[this.field().options ?? ''] ?? []);
  // a different row/form was passed in -> forget the "Other" choice made for the previous one
  private reset = effect(() => { this.model(); untracked(() => this.otherMode.set(false)); });

  text() { const v = this.model()[this.field().key]; return v == null ? '' : String(v); }
  set(v: unknown) { this.model()[this.field().key] = v; }

  isOther(): boolean {
    const v = this.text().trim();
    return this.otherMode() || (v !== '' && !this.list().some(o => o.toLowerCase() === v.toLowerCase()));
  }
  selectValue(): string { return this.isOther() ? '__other' : this.list().find(o => o.toLowerCase() === this.text().trim().toLowerCase()) ?? ''; }
  pick(v: string) {
    if (v === '__other') { this.otherMode.set(true); if (this.list().includes(this.text())) this.set(''); }
    else { this.otherMode.set(false); this.set(v); }
  }
}
