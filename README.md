# Portfolio — .NET 9 Clean Architecture + Angular 19

## API (api/)
    cd api   # open Portfolio.sln in Visual Studio/Rider, or:
    dotnet run --project Portfolio.Api        # Swagger: http://localhost:5080/swagger
SQLite DB is created and seeded from your CV on first run. For SQL Server, replace `UseSqlite` in
`Portfolio.Infrastructure/Data.cs` and add the `Microsoft.EntityFrameworkCore.SqlServer` package.

## Web (web/)
    ng new portfolio-web --standalone --style=scss --routing=false --ssr=false
    cp -r web/src/* portfolio-web/src/       
    cd portfolio-web && ng serve            
API URL lives in `src/app/core/config.ts`.

    src/app
    ├─ core/       api.service, auth.service, auth.interceptor, auth.guard, models, config
    ├─ features/
    │  ├─ portfolio/  home.component   (public site)
    │  └─ admin/      login, admin-layout, resource-page (generic CRUD), resources.ts (field config)
    ├─ app.routes.ts  app.config.ts  app.component.ts

Layers: Domain (entities) ← Application (DTOs, service, IRepository) ← Infrastructure (EF Core, seed) ← Api (controllers).
Edit your content in the seed block of `Data.cs`, then delete `portfolio.db` to reseed.

## Admin API
Dev login: POST /api/auth/login with admin@local.test / ChangeMe!123 (see appsettings.Development.json), then send `Authorization: Bearer <token>` to /api/admin/{profile,projects,skills,experience,messages}.
Production: set env vars Jwt__Key (32+ chars), Admin__Email, Admin__Password, ConnectionStrings__Default, Cors__Origins__0. `docker build -t portfolio-api api`.
