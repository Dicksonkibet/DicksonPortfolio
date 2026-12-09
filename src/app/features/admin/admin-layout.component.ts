import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { RESOURCES } from './resources';

@Component({
  selector: 'app-admin-layout', standalone: true, imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `<div class="admin">
    <aside><strong>Admin<span>.</span></strong>
      <nav>@for (r of resources; track r.path) { <a [routerLink]="r.path" routerLinkActive="on">{{ r.title }}</a> }</nav>
      <a routerLink="/" class="muted">← View site</a><button class="btn ghost" (click)="auth.logout()">Log out</button></aside>
    <section class="content"><router-outlet /></section></div>`,
})
export class AdminLayoutComponent { auth = inject(AuthService); resources = RESOURCES; }
