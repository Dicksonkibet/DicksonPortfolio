# Portfolio platform — .NET 9 + PostgreSQL + Angular

Anyone can register, build their own portfolio and edit it. You (the **superadmin**) control the platform: restrict users,
choose where photos are stored, and answer help requests. No payments yet, but every content change is logged so you can bill per update later.

## Features
**Users**
* Register / sign in, change password. Their page lives at `/u/<username>`.
* Edit profile, projects, experience, skills; read visitor messages.
* Upload a profile photo (resized in the browser, stored in your configured storage, only the link is kept in the database).
* **Help & support**: send a request to you and read your reply in the dashboard.

**Superadmin** (`/admin/users`, `/admin/support-inbox`, `/admin/settings`)
* Per user: suspend, hide page, read-only, disable photo upload, limits for projects/skills/experience, private note, role, reset password, delete.
* **Settings → Photo storage**: switch between server disk and any S3-compatible bucket (Cloudflare R2, AWS S3, Backblaze B2, Wasabi, MinIO),
  with a *Test connection* button (uploads, downloads and deletes a tiny file). The secret key is stored encrypted and never sent back to the browser.
* **Settings → Support contact**: an email shown on the login and help pages.
* **Support inbox**: reply to requests and mark them resolved.
* Update counter: the `ActivityLogs` table gets a row per create/update/delete (ready for per-update billing).

**App**
* Toast notifications everywhere (animated success tick, progress bar, pause on hover/touch).
* Mobile-first admin: sticky app bar with swipeable tabs, tables turn into cards, full-screen forms, 44px touch targets.

## Security notes
* Roles and suspension are re-checked in the database on every request. The owner id is never accepted from the browser.
* Photos are checked by their real bytes (JPEG/PNG/WebP only) and size, and can only be changed through the photo endpoint.
* Rate limits per IP on login, register, contact, photo upload and support requests.

## Run locally
1. PostgreSQL: `docker run --name pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=portfolio -p 5432:5432 -d postgres:16`
2. API: `cd api && dotnet run --project Portfolio.Api` (Swagger at /swagger). Tables are created on first start.
3. First start creates the superadmin from `Admin:Email` / `Admin:Password` / `Admin:Username`
   (dev values in `appsettings.Development.json`) and seeds the example portfolio at `/u/dickson`.
4. Web: `cd web/portfolio-web && npm install && npm start` (API URL in `src/app/core/config.ts`).
5. Photos work immediately with the *local* provider (files go to `api/Portfolio.Api/uploads`). Change it under Settings.

## Production (Render + Neon)
* Database: set `ConnectionStrings__Default` to your Neon string (a `postgresql://…` URL or a normal Npgsql string).
* API env vars: `Jwt__Key` (32+ random chars; it also encrypts the storage secret, so don't rotate it casually),
  `Admin__Email`, `Admin__Password`, `Admin__Username`, `Cors__Origins__0` (your site URL), optional `Registration__Open=false`.
* Web (static site): root directory `web/portfolio-web`, build `node set-env.cjs && npm install && npm run build`,
  publish `dist/portfolio-web/browser`, env `API_URL=https://<api>.onrender.com/api`, rewrite `/*` → `/index.html`.
* **Photos in production**: sign in as superadmin → Settings → choose an S3-compatible bucket → Save → Test connection.
  Don't rely on the *local* provider on Render: its disk is wiped on every deploy (unless you attach a disk and set `Storage__LocalPath`).

## Database changes
New tables from this version (`AppSettings`, `SupportTickets`) are added automatically on startup by idempotent `CREATE TABLE IF NOT EXISTS`
statements (`SchemaPatches` in `Portfolio.Infrastructure/Data.cs`), so an already-deployed database upgrades itself.
That is a stop-gap. Before the next schema change, move to EF migrations:
`dotnet tool install -g dotnet-ef`, add `Microsoft.EntityFrameworkCore.Design` to Portfolio.Api,
`dotnet ef migrations add Initial -p Portfolio.Infrastructure -s Portfolio.Api`, and replace `EnsureCreatedAsync()` + the patches with `MigrateAsync()`
(on an existing database, mark `Initial` as applied first).

## Layout
    api/  Portfolio.Domain ← Portfolio.Application (services, DTOs) ← Portfolio.Infrastructure (EF Core/Npgsql, storage, settings, seed) ← Portfolio.Api (controllers)
    web/portfolio-web/src/app  core/ (auth, api, toasts)  shared/  features/landing  features/portfolio  features/admin
