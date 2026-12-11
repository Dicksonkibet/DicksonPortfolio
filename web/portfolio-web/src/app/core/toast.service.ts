import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';
export interface Toast { id: number; kind: ToastKind; title: string; message?: string; duration: number; }

/** App-wide notifications. Call from any component: toast.success('Saved', 'Your page is updated.') */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly items = signal<Toast[]>([]);
  private n = 0;
  success(title: string, message?: string, duration = 4500) { return this.push('success', title, message, duration); }
  error(title: string, message?: string, duration = 7500) { return this.push('error', title, message, duration); }
  info(title: string, message?: string, duration = 5000) { return this.push('info', title, message, duration); }
  dismiss(id: number) { this.items.update(a => a.filter(t => t.id !== id)); }
  private push(kind: ToastKind, title: string, message: string | undefined, duration: number) {
    const id = ++this.n;
    this.items.update(a => [...a.slice(-3), { id, kind, title, message, duration }]);   // at most 4 visible
    return id;
  }
}
