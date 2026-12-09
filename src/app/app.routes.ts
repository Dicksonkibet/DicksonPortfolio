import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { RESOURCES } from './features/admin/resources';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/portfolio/home.component').then(m => m.HomeComponent) },
  { path: 'admin/login', loadComponent: () => import('./features/admin/login.component').then(m => m.LoginComponent) },
  { path: 'admin', canActivate: [authGuard],
    loadComponent: () => import('./features/admin/admin-layout.component').then(m => m.AdminLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./features/admin/dashboard.component').then(m => m.DashboardComponent) },
      ...RESOURCES.map(r => ({ path: r.path, data: r, loadComponent: () => import('./features/admin/resource-page.component').then(m => m.ResourcePageComponent) })),
    ] },
  { path: '**', redirectTo: '' },
];
