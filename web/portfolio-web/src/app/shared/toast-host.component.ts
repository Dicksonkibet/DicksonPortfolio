import { Component, OnDestroy, OnInit, inject, input, signal } from '@angular/core';
import { Toast, ToastService } from '../core/toast.service';
import { IconComponent } from './icon.component';

/** One toast: animated icon, countdown bar, pauses while hovered or touched, dismissible. */
@Component({
  selector: 'app-toast-item', standalone: true, imports: [IconComponent],
  template: `
  <div class="toast-item" [class]="'k-' + t().kind" [attr.role]="t().kind === 'error' ? 'alert' : 'status'"
       (mouseenter)="pause()" (mouseleave)="resume()" (touchstart)="pause()" (touchend)="resume()" (touchcancel)="resume()">
    <span class="t-ico">
      @switch (t().kind) {
        @case ('success') { <svg viewBox="0 0 52 52" aria-hidden="true"><circle class="t-circle" cx="26" cy="26" r="23"/><path class="t-check" d="M15 27.5l7.5 7.5L37 19.5"/></svg> }
        @case ('error') { <app-icon name="alert" /> }
        @default { <app-icon name="bolt" /> }
      }
    </span>
    <div class="t-body"><b>{{ t().title }}</b>@if (t().message) { <span>{{ t().message }}</span> }</div>
    <button type="button" class="t-x" (click)="close()" aria-label="Dismiss"><app-icon name="x" /></button>
    <i class="t-bar" [style.animation-duration.ms]="t().duration" [class.paused]="paused()"></i>
  </div>`,
})
export class ToastItemComponent implements OnInit, OnDestroy {
  t = input.required<Toast>();
  private svc = inject(ToastService);
  paused = signal(false);
  private left = 0; private started = 0; private timer?: ReturnType<typeof setTimeout>;
  ngOnInit() { this.left = this.t().duration; this.start(); }
  ngOnDestroy() { clearTimeout(this.timer); }
  private start() { this.started = Date.now(); this.timer = setTimeout(() => this.close(), this.left); }
  pause() { if (this.paused()) return; clearTimeout(this.timer); this.left -= Date.now() - this.started; this.paused.set(true); }
  resume() { if (!this.paused()) return; this.paused.set(false); this.start(); }
  close() { this.svc.dismiss(this.t().id); }
}

@Component({
  selector: 'app-toast-host', standalone: true, imports: [ToastItemComponent],
  template: `<div class="toasts" aria-live="polite">@for (t of svc.items(); track t.id) { <app-toast-item [t]="t" /> }</div>`,
})
export class ToastHostComponent { svc = inject(ToastService); }
