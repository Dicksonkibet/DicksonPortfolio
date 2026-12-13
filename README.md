# Portfolio platform — .NET 9 + PostgreSQL + Angular

Anyone can register, build their own portfolio and edit it. You (the **superadmin**) control the platform: restrict users,
choose where photos are stored, and answer help requests. No payments yet, but every content change is logged so you can bill per update later.

## Features
**Users**
* Register, confirm their email by link, sign in, reset a forgotten password by link. Page at `/u/<username>`.
* **Setup guide** (`/admin/setup`): a step-by-step wizard (basics + photo, summary, experience, education, skills, projects, contact) with a progress score. The dashboard always shows the next best step.
* Edit everything later from the dashboard; read visitor messages; **Help & support** requests to you.
* **My CV** (`/admin/cv`): a professional A4 PDF built from their portfolio. Two templates (Modern, Classic), accent colours, choose to include phone / projects / photo. Visitors can also download it from the public page (the owner can switch that off). Generated in the browser, nothing is stored.
* Structured fields instead of free text: field of work, "open to", skill category and level, project type, employment type. Choose from a list or pick **Other** and describe it.

**Superadmin** (`/admin/users`, `/admin/support-inbox`, `/admin/settings`)
* Per user: suspend, hide page, read-only, disable photo upload, limits, note, role, reset password, mark email verified, delete.
* **Settings**
  * **Photo storage**: server disk, **Cloudinary**, or any S3-compatible bucket (R2, S3, B2, Wasabi, MinIO). Secrets are stored encrypted. *Test connection* checks upload, public download and delete.
  * **Email (Brevo)**: API key, sender, site URL, *Send test email*.
  * **Dropdown lists**: edit every list. Custom "Other" entries people typed are shown under each list so you can promote the common ones with one click.
  * **Support contact** email.
* Support inbox: reply and mark resolved. `ActivityLogs` counts every change (ready for per-update billing).

## Email (Brevo)
Create a Brevo account, make an API key (SMTP & API), add and verify a sender (authenticate your domain for deliverability). In **Settings → Email** enter the key, sender and your site URL, save, then *Send test email*.
Or use env vars on the API: `Brevo__ApiKey`, `Email__FromEmail`, `Email__FromName`, `App__BaseUrl` (settings saved in the UI take priority).
* Until email is configured, new accounts are activated immediately and "forgot password" is unavailable (the page says so). Once configured, new accounts must click the emailed link (48 h); existing accounts stay verified.
* Links: `<site>/verify-email?token=…` and `<site>/reset-password?token=…`. Only a hash of each token is stored; tokens are single use. Reset links last 1 hour. Repeat requests are limited to one email per minute per account.

## CV photos
The CV can embed the profile photo. The browser must be allowed to read it: Cloudinary works out of the box; for an S3/R2 bucket add a CORS rule allowing GET from your site; the local provider already sends CORS headers. If the photo cannot be read, the CV is still created without it and the user is told.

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
* Optional email env vars: see **Email (Brevo)** above. Set `Cors__Origins__0` to your site URL.
* Web (static site): root directory `web/portfolio-web`, build `node set-env.cjs && npm install && npm run build`,
  publish `dist/portfolio-web/browser`, env `API_URL=https://<api>.onrender.com/api`, rewrite `/*` → `/index.html`.
* **Photos in production**: sign in as superadmin → Settings → choose an S3-compatible bucket → Save → Test connection.
  Don't rely on the *local* provider on Render: its disk is wiped on every deploy (unless you attach a disk and set `Storage__LocalPath`).

## Database changes
New tables and columns from this version (`AppSettings`, `SupportTickets`, `EmailTokens`, `Educations`, `Users.EmailVerified`, extra profile/project/skill/experience columns) are added automatically on startup by idempotent `CREATE TABLE IF NOT EXISTS`
statements (`SchemaPatches` in `Portfolio.Infrastructure/Data.cs`), so an already-deployed database upgrades itself.
That is a stop-gap. Before the next schema change, move to EF migrations:
`dotnet tool install -g dotnet-ef`, add `Microsoft.EntityFrameworkCore.Design` to Portfolio.Api,
`dotnet ef migrations add Initial -p Portfolio.Infrastructure -s Portfolio.Api`, and replace `EnsureCreatedAsync()` + the patches with `MigrateAsync()`
(on an existing database, mark `Initial` as applied first).

## Layout
    api/  Portfolio.Domain ← Portfolio.Application (services, DTOs) ← Portfolio.Infrastructure (EF Core/Npgsql, storage, settings, seed) ← Portfolio.Api (controllers)
    web/portfolio-web/src/app  core/ (auth, api, toasts)  shared/  features/landing  features/portfolio  features/admin
