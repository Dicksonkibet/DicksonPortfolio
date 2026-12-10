import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly dark = signal(true);

  constructor() {
    const saved = localStorage.getItem('theme');
    if (saved) this.dark.set(saved === 'dark');
    this.apply();
  }

  toggle(): void {
    this.dark.update(v => !v);
    localStorage.setItem('theme', this.dark() ? 'dark' : 'light');
    this.apply();
  }

  private apply(): void {
    document.documentElement.dataset['theme'] = this.dark() ? 'dark' : 'light';
  }
}
