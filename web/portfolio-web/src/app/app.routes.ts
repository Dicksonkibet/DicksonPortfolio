import { Routes } from '@angular/router';
import { authGuard, superAdminGuard } from './core/auth.guard';
import { RESOURCES } from './features/admin/resources';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/landing/landing.component').then(m => m.LandingComponent) },
  { path: 'u/:username', loadComponent: () => import('./features/portfolio/home.component').then(m => m.HomeComponent) },
  { path: 'login', loadComponent: () => import('./features/admin/login.component').then(m => m.LoginComponent) },
  { path: 'register', loadComponent: () => import('./features/admin/register.component').then(m => m.RegisterComponent) },
  { path: 'check-email', loadComponent: () => import('./features/admin/email-pages.component').then(m => m.CheckEmailComponent) },
  { path: 'verify-email', loadComponent: () => import('./features/admin/email-pages.component').then(m => m.VerifyEmailComponent) },
  { path: 'forgot-password', loadComponent: () => import('./features/admin/email-pages.component').then(m => m.ForgotPasswordComponent) },
  { path: 'reset-password', loadComponent: () => import('./features/admin/email-pages.component').then(m => m.ResetPasswordComponent) },
  { path: 'admin/login', redirectTo: 'login' },
  { path: 'admin', canActivate: [authGuard],
    loadComponent: () => import('./features/admin/admin-layout.component').then(m => m.AdminLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./features/admin/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'setup', loadComponent: () => import('./features/setup/setup.component').then(m => m.SetupComponent) },
      { path: 'cv', loadComponent: () => import('./features/cv/cv-page.component').then(m => m.CvPageComponent) },
      { path: 'account', loadComponent: () => import('./features/admin/account.component').then(m => m.AccountComponent) },
      { path: 'support', loadComponent: () => import('./features/admin/support.component').then(m => m.SupportComponent) },
      { path: 'support-inbox', canActivate: [superAdminGuard], loadComponent: () => import('./features/admin/support-admin.component').then(m => m.SupportAdminComponent) },
      { path: 'settings', canActivate: [superAdminGuard], loadComponent: () => import('./features/admin/settings.component').then(m => m.SettingsComponent) },
      { path: 'users', canActivate: [superAdminGuard], loadComponent: () => import('./features/admin/users.component').then(m => m.UsersComponent) },
      ...RESOURCES.map(r => ({ path: r.path, data: r, loadComponent: () => import('./features/admin/resource-page.component').then(m => m.ResourcePageComponent) })),
    ] },
  { path: '**', redirectTo: '' },
];
