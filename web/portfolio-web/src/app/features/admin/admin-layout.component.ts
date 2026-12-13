import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ThemeService } from '../../core/theme.service';
import { IconComponent } from '../../shared/icon.component';
import { RESOURCES } from './resources';

@Component({
  selector: 'app-admin-layout', standalone: true, imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
  <div class="admin">
    <aside class="side">
      <div class="brand"><span class="mono">P</span><div>Portfolio<span class="gradient-text">.</span><small class="muted">{{ auth.user()?.username }}</small></div></div>
      <nav>
        <a routerLink="dashboard" routerLinkActive="on"><app-icon name="grid" />Dashboard</a>
        @for (r of resources; track r.path) { <a [routerLink]="r.path" routerLinkActive="on"><app-icon [name]="r.icon ?? 'folder'" />{{ r.title }}</a> }
        <a routerLink="setup" routerLinkActive="on"><app-icon name="check" />Setup guide</a>
        <a routerLink="cv" routerLinkActive="on"><app-icon name="file" />My CV</a>
        <a routerLink="account" routerLinkActive="on"><app-icon name="shield" />Account</a>
        @if (auth.isSuperAdmin()) {
          <a routerLink="users" routerLinkActive="on"><app-icon name="award" />Users</a>
          <a routerLink="support-inbox" routerLinkActive="on"><app-icon name="mail" />Support inbox</a>
          <a routerLink="settings" routerLinkActive="on"><app-icon name="bolt" />Settings</a>
        } @else { <a routerLink="support" routerLinkActive="on"><app-icon name="send" />Help &amp; support</a> }
      </nav>
      <div class="foot">
        <a [routerLink]="['/u', auth.user()?.username]" class="btn ghost sm"><app-icon name="external" /><span>My page</span></a>
        <button class="btn ghost sm" (click)="theme.toggle()"><app-icon [name]="theme.dark() ? 'sun' : 'moon'" /><span>{{ theme.dark() ? 'Light' : 'Dark' }} mode</span></button>
        <button class="btn ghost sm" (click)="auth.logout()"><app-icon name="logout" /><span>Log out</span></button>
      </div>
    </aside>
    <section class="main"><router-outlet /></section>
  </div>`,
})
export class AdminLayoutComponent { auth = inject(AuthService); theme = inject(ThemeService); resources = RESOURCES; }
