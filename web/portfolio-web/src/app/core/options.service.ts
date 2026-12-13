import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { OptionLists } from './models';

/** The dropdown lists the superadmin manages (professions, skill categories, ...). Loaded once and shared. */
@Injectable({ providedIn: 'root' })
export class OptionsService {
  private api = inject(ApiService);
  readonly lists = signal<OptionLists>({});
  private loaded = false;
  load(force = false) {
    if (this.loaded && !force) return;
    this.loaded = true;
    this.api.options().subscribe({ next: l => this.lists.set(l), error: () => { this.loaded = false; } });
  }
}
