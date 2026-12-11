import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/theme.service';
import { ToastHostComponent } from './shared/toast-host.component';

@Component({ selector: 'app-root', standalone: true, imports: [RouterOutlet, ToastHostComponent], template: '<router-outlet /><app-toast-host />' })
export class AppComponent {
  private theme = inject(ThemeService); // applies saved theme on every page, including admin
}
