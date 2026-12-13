using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Npgsql;
using Portfolio.Application;
using Portfolio.Domain;
namespace Portfolio.Infrastructure;

public class AppDbContext(DbContextOptions<AppDbContext> o) : DbContext(o)
{
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<Profile> Profiles => Set<Profile>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<Skill> Skills => Set<Skill>();
    public DbSet<Experience> Experiences => Set<Experience>();
    public DbSet<Education> Educations => Set<Education>();
    public DbSet<ContactMessage> ContactMessages => Set<ContactMessage>();
    public DbSet<ActivityLog> ActivityLogs => Set<ActivityLog>();
    public DbSet<SupportTicket> SupportTickets => Set<SupportTicket>();
    public DbSet<AppSetting> AppSettings => Set<AppSetting>();
    public DbSet<EmailToken> EmailTokens => Set<EmailToken>();

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<AppUser>(e => { e.HasIndex(u => u.Email).IsUnique(); e.HasIndex(u => u.Username).IsUnique(); });
        // Deleting a user removes everything they own (the database does it via ON DELETE CASCADE).
        Owned<Profile>(m); Owned<Project>(m); Owned<Skill>(m); Owned<Experience>(m); Owned<Education>(m); Owned<ContactMessage>(m);
        m.Entity<Profile>().HasIndex(p => p.OwnerId).IsUnique();   // one profile per user
        m.Entity<EmailToken>(e => { e.HasOne<AppUser>().WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade); e.HasIndex(t => t.TokenHash); });
        m.Entity<AppSetting>(e => e.HasIndex(a => a.Name).IsUnique());
        m.Entity<SupportTicket>(e => { e.HasOne<AppUser>().WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade); e.HasIndex(t => t.UserId); });
        m.Entity<ActivityLog>(e => { e.HasOne<AppUser>().WithMany().HasForeignKey(a => a.UserId).OnDelete(DeleteBehavior.Cascade); e.HasIndex(a => a.UserId); });
    }
    static void Owned<T>(ModelBuilder m) where T : OwnedEntity =>
        m.Entity<T>(e => e.HasOne<AppUser>().WithMany().HasForeignKey(x => x.OwnerId).OnDelete(DeleteBehavior.Cascade));
}

public class Repository<T>(AppDbContext db) : IRepository<T> where T : BaseEntity
{
    IQueryable<T> Q(Expression<Func<T, bool>>? where) { IQueryable<T> q = db.Set<T>().AsNoTracking(); return where is null ? q : q.Where(where); }
    public async Task<IReadOnlyList<T>> ListAsync(Expression<Func<T, bool>>? where, CancellationToken ct = default) => await Q(where).OrderBy(x => x.Id).ToListAsync(ct);
    public Task<int> CountAsync(Expression<Func<T, bool>>? where, CancellationToken ct = default) => Q(where).CountAsync(ct);
    public Task<T?> FirstOrDefaultAsync(Expression<Func<T, bool>> where, CancellationToken ct = default) => Q(where).FirstOrDefaultAsync(ct);
    public async Task<T?> GetByIdAsync(int id, CancellationToken ct = default) => await db.Set<T>().AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
    public async Task AddAsync(T e, CancellationToken ct = default)
    {
        db.Set<T>().Add(e);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        { db.Entry(e).State = EntityState.Detached; throw new ServiceException(409, "That value is already in use."); }
    }
    public async Task UpdateAsync(T e, CancellationToken ct = default) { db.Set<T>().Update(e); await db.SaveChangesAsync(ct); }
    public async Task DeleteAsync(T e, CancellationToken ct = default) { db.Set<T>().Remove(e); await db.SaveChangesAsync(ct); }
}

public static class ConnectionStrings
{
    /// <summary>
    /// Accepts a normal Npgsql string ("Host=...;Database=...") or a URL like postgres://user:pass@host:5432/db
    /// (what Render, Railway, Heroku and Neon hand out). Also falls back to a DATABASE_URL variable.
    /// </summary>
    public static string Resolve(IConfiguration c)
    {
        var raw = c.GetConnectionString("Default");
        if (string.IsNullOrWhiteSpace(raw)) raw = c["DATABASE_URL"];
        if (string.IsNullOrWhiteSpace(raw)) throw new InvalidOperationException("No database configured. Set ConnectionStrings__Default (or DATABASE_URL) to your PostgreSQL connection string.");
        if (!raw.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) && !raw.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase)) return raw;

        var uri = new Uri(raw);
        var ui = uri.UserInfo.Split(':', 2);
        return new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort || uri.Port <= 0 ? 5432 : uri.Port,
            Database = uri.AbsolutePath.TrimStart('/'),
            Username = Uri.UnescapeDataString(ui[0]),
            Password = ui.Length > 1 ? Uri.UnescapeDataString(ui[1]) : "",
            SslMode = SslMode.Prefer,
        }.ConnectionString;
    }
}

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection s, IConfiguration c)
    {
        s.AddDbContext<AppDbContext>(o => o.UseNpgsql(ConnectionStrings.Resolve(c)));
        s.Configure<JwtOptions>(c.GetSection("Jwt"));
        return s.AddScoped(typeof(IRepository<>), typeof(Repository<>))
                .AddSingleton<IPasswordHasher, PasswordHasher>()
                .AddScoped<ITokenService, TokenService>()
                .AddScoped<IUserAdminService, UserAdminService>()
                // photo storage + superadmin settings
                .AddSingleton<SecretProtector>().AddSingleton<LocalFiles>()
                .AddScoped<AppSettingsStore>().AddScoped<ConfigurablePhotoStorage>()
                .AddScoped<IPhotoStorage>(sp => sp.GetRequiredService<ConfigurablePhotoStorage>())
                .AddScoped<ISettingsService, SettingsService>().AddScoped<IOptionsService, OptionsService>()
                .AddScoped<EmailService>().AddScoped<IEmailService>(sp => sp.GetRequiredService<EmailService>())
                .AddHttpClient<S3Client>().Services.AddHttpClient<CloudinaryClient>().Services.AddHttpClient<BrevoClient>().Services;
    }

    /// <summary>
    /// EnsureCreated builds an empty database but never adds tables to an existing one. These idempotent statements add the tables
    /// introduced after the first release, so an already-deployed database upgrades itself on the next start. They are a no-op on a fresh database.
    /// Prefer EF migrations for future changes (see README).
    /// </summary>
    static readonly string[] SchemaPatches =
    [
        """CREATE TABLE IF NOT EXISTS "AppSettings" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "CreatedAt" timestamp with time zone NOT NULL, "Name" character varying(50) NOT NULL, "Value" text NOT NULL)""",
        """CREATE UNIQUE INDEX IF NOT EXISTS "IX_AppSettings_Name" ON "AppSettings" ("Name")""",
        """CREATE TABLE IF NOT EXISTS "SupportTickets" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "CreatedAt" timestamp with time zone NOT NULL, "UserId" integer NOT NULL REFERENCES "Users" ("Id") ON DELETE CASCADE, "Subject" character varying(150) NOT NULL, "Message" character varying(2000) NOT NULL, "Status" character varying(20) NOT NULL, "AdminReply" character varying(2000) NOT NULL, "RepliedAt" timestamp with time zone NULL)""",
        """CREATE INDEX IF NOT EXISTS "IX_SupportTickets_UserId" ON "SupportTickets" ("UserId")""",
        // email verification + password reset (existing users count as verified)
        """ALTER TABLE "Users" ADD COLUMN IF NOT EXISTS "EmailVerified" boolean NOT NULL DEFAULT true""",
        """CREATE TABLE IF NOT EXISTS "EmailTokens" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "CreatedAt" timestamp with time zone NOT NULL, "UserId" integer NOT NULL REFERENCES "Users" ("Id") ON DELETE CASCADE, "Purpose" character varying(10) NOT NULL, "TokenHash" character varying(64) NOT NULL, "ExpiresAt" timestamp with time zone NOT NULL, "UsedAt" timestamp with time zone NULL)""",
        """CREATE INDEX IF NOT EXISTS "IX_EmailTokens_TokenHash" ON "EmailTokens" ("TokenHash")""",
        // structured profile / CV fields
        """ALTER TABLE "Profiles" ADD COLUMN IF NOT EXISTS "Profession" character varying(100) NOT NULL DEFAULT ''""",
        """ALTER TABLE "Profiles" ADD COLUMN IF NOT EXISTS "Availability" character varying(100) NOT NULL DEFAULT ''""",
        """ALTER TABLE "Profiles" ADD COLUMN IF NOT EXISTS "Phone" character varying(40) NOT NULL DEFAULT ''""",
        """ALTER TABLE "Profiles" ADD COLUMN IF NOT EXISTS "ShowPhone" boolean NOT NULL DEFAULT false""",
        """ALTER TABLE "Profiles" ADD COLUMN IF NOT EXISTS "AllowCv" boolean NOT NULL DEFAULT true""",
        """ALTER TABLE "Profiles" ADD COLUMN IF NOT EXISTS "Website" character varying(300) NOT NULL DEFAULT ''""",
        """ALTER TABLE "Projects" ADD COLUMN IF NOT EXISTS "Category" character varying(100) NOT NULL DEFAULT ''""",
        """ALTER TABLE "Skills" ADD COLUMN IF NOT EXISTS "Level" character varying(30) NOT NULL DEFAULT ''""",
        """ALTER TABLE "Experiences" ADD COLUMN IF NOT EXISTS "EmploymentType" character varying(60) NOT NULL DEFAULT ''""",
        """ALTER TABLE "Experiences" ADD COLUMN IF NOT EXISTS "Location" character varying(100) NOT NULL DEFAULT ''""",
        """CREATE TABLE IF NOT EXISTS "Educations" ("Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "CreatedAt" timestamp with time zone NOT NULL, "OwnerId" integer NOT NULL REFERENCES "Users" ("Id") ON DELETE CASCADE, "Institution" character varying(150) NOT NULL, "Qualification" character varying(150) NOT NULL, "Period" character varying(60) NOT NULL, "Details" character varying(4000) NOT NULL, "SortOrder" integer NOT NULL)""",
        """CREATE INDEX IF NOT EXISTS "IX_Educations_OwnerId" ON "Educations" ("OwnerId")""",
    ];

    public static async Task InitialiseDatabaseAsync(this IServiceProvider sp)
    {
        using var scope = sp.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var log = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Seed");
        // Creates tables on an empty database. It never alters existing tables - see README "Changing the schema later".
        await db.Database.EnsureCreatedAsync();
        foreach (var sql in SchemaPatches) await db.Database.ExecuteSqlRawAsync(sql);

        if (await db.Users.AnyAsync(u => u.Role == Roles.SuperAdmin)) return;
        var cfg = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var email = cfg["Admin:Email"]?.Trim().ToLowerInvariant(); var pwd = cfg["Admin:Password"]; var username = (cfg["Admin:Username"] ?? "dickson").Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(pwd))
        { log.LogWarning("No superadmin exists and Admin:Email / Admin:Password are not set - nobody will be able to manage users."); return; }

        var admin = new AppUser { Email = email, Username = username, Role = Roles.SuperAdmin, EmailVerified = true, PasswordHash = scope.ServiceProvider.GetRequiredService<IPasswordHasher>().Hash(pwd), MaxProjects = 1000, MaxSkills = 1000, MaxExperience = 1000 };
        db.Users.Add(admin);
        await db.SaveChangesAsync();   // need admin.Id for the seed content below
        var id = admin.Id;

        db.Profiles.Add(new Profile
        {
            OwnerId = id,
            Name = "Dickson Kibet Ngetich",
            Title = "Software Engineer | Full Stack Developer (.NET, React, Angular)",
            Profession = "Software Engineering", Availability = "Open to full-time roles",
            Location = "Nairobi, Kenya",
            Email = "ngetichdickson64@gmail.com",
            LinkedIn = "https://linkedin.com/in/dickson-ngetich-b8009531a",
            GitHub = "https://github.com/",
            Summary = "Full Stack Software Engineer with a BSc in Computer Science and hands-on experience building enterprise insurance, financial and government systems with C#, ASP.NET, Entity Framework, SQL Server, React/TypeScript and Angular. I ship features end to end, from database to UI."
        });
        db.Experiences.AddRange(
            new Experience { OwnerId = id, SortOrder = 1, EmploymentType = "Full-time", Role = "Software Engineer", Company = "Expaq Creations Limited", Period = "Jan 2026 – Present", Highlights = "Build enterprise government, insurance and marine systems on ASP.NET MVC/Web API, EF, React/TypeScript and Angular|ORPP / IPPMS: party body position holders, statistics API, membership consent flow, OTP-verified resignation, notification templates|Estimate platform: vehicle booking check-in/out, repair status, reserves and API keys; Word generation with Syncfusion DocIO|Marine back office: migrating legacy MVC to a V2 API + DTO mapping + Zod + reusable React forms (13+ settings modules)|RBAC, audit trails and secure API key hashing to government security standards" },
            new Experience { OwnerId = id, SortOrder = 2, EmploymentType = "Internship", Role = "Intern", Company = "Expaq Creations Limited", Period = "Nov 2025 – Dec 2025", Highlights = "Supported an insurance management system on ASP.NET Core and Angular|Gained exposure to Git workflows and team code reviews" },
            new Experience { OwnerId = id, SortOrder = 3, EmploymentType = "Attachment / Industrial placement", Role = "Industrial Attaché", Company = "Micropoint Systems Limited", Period = "May 2025 – Aug 2025", Highlights = "Developed PowerFinancial software with Angular, ASP.NET Core and SQL Server|Optimised financial modules and backend queries; supported deployments" },
            new Experience { OwnerId = id, SortOrder = 4, EmploymentType = "Attachment / Industrial placement", Role = "Industrial Attaché", Company = "Micropoint Systems Limited", Period = "May 2024 – Aug 2024", Highlights = "Assisted in developing and testing PowerFinancial modules; learned SQL Server database design" });
        db.Projects.AddRange(
            new Project { OwnerId = id, SortOrder = 1, Category = "Web app", Title = "ORPP Government System", Summary = "Party registration, compliance tracking and regulatory reporting with secure authentication, role-based permissions and full audit logging.", Stack = "ASP.NET MVC,React,SQL Server", LiveUrl = "https://ippms.orpp.or.ke" },
            new Project { OwnerId = id, SortOrder = 2, Category = "Web app", Title = "DevKen CBC School Management", Summary = "Multi-tenant platform for Kenya's Competency-Based Curriculum: student records, academics, assessments, finance and library on Clean Architecture.", Stack = "ASP.NET Core 9,EF Core,PostgreSQL,Angular 19,Docker", LiveUrl = "https://e-shule.devken.co.ke/" },
            new Project { OwnerId = id, SortOrder = 3, Category = "E-commerce", Title = "CampusConnect Marketplace", Summary = "Campus marketplace with role-based UI, admin console, landlord document verification, Leaflet maps, Cloudflare Turnstile and idle auto-logout.", Stack = ".NET 8,React,Vite,Tailwind" },
            new Project { OwnerId = id, SortOrder = 4, Category = "Web app", Title = "School Finance Management", Summary = "Fees and payments platform with role-based auth, real-time reporting and automated receipt generation.", Stack = "Angular,ASP.NET Core,SQL Server", LiveUrl = "https://devken.co.ke/" });
        string[][] sk = [["Backend", "C#", "ASP.NET Core", "ASP.NET MVC", "Web API", "EF Core", "LINQ", "Clean Architecture", "Autofac"], ["Frontend", "Angular", "React", "TypeScript", "React Hook Form", "Zod", "Bootstrap 5", "i18next"], ["Databases", "SQL Server", "PostgreSQL", "MySQL", "Query optimisation"], ["Tools", "Git & GitHub", "Docker", "Agile/Scrum", "RBAC & audit logging", "Syncfusion DocIO"]];
        foreach (var g in sk) foreach (var n in g.Skip(1)) db.Skills.Add(new Skill { OwnerId = id, Category = g[0], Name = n });
        await db.SaveChangesAsync();
        log.LogInformation("Created superadmin {Email} with portfolio at /u/{Username}", email, username);
    }
}

public class UserAdminService(AppDbContext db, IPasswordHasher hasher) : IUserAdminService
{
    public async Task<IReadOnlyList<UserAdminDto>> ListAsync(CancellationToken ct)
    {
        var users = await db.Users.AsNoTracking().OrderBy(u => u.CreatedAt).ToListAsync(ct);
        var projects = await db.Projects.GroupBy(x => x.OwnerId).Select(g => new { g.Key, N = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.N, ct);
        var skills = await db.Skills.GroupBy(x => x.OwnerId).Select(g => new { g.Key, N = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.N, ct);
        var exp = await db.Experiences.GroupBy(x => x.OwnerId).Select(g => new { g.Key, N = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.N, ct);
        var msgs = await db.ContactMessages.GroupBy(x => x.OwnerId).Select(g => new { g.Key, N = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.N, ct);
        var updates = await db.ActivityLogs.GroupBy(x => x.UserId).Select(g => new { g.Key, N = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.N, ct);
        return users.Select(u => new UserAdminDto(u.Id, u.Email, u.Username, u.Role, u.IsActive, u.EmailVerified, u.IsPublished, u.CanEdit, u.CanUploadPhoto,
            u.MaxProjects, u.MaxSkills, u.MaxExperience, u.AdminNote, u.CreatedAt, u.LastLoginAt,
            projects.GetValueOrDefault(u.Id), skills.GetValueOrDefault(u.Id), exp.GetValueOrDefault(u.Id), msgs.GetValueOrDefault(u.Id), updates.GetValueOrDefault(u.Id))).ToList();
    }

    public async Task UpdateAsync(int id, int actingUserId, UpdateUserRequest r, CancellationToken ct)
    {
        var u = await db.Users.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new ServiceException(404, "User not found.");
        if (!Roles.IsValid(r.Role)) throw new ServiceException(400, "Role must be 'user' or 'superadmin'.");
        if (r.MaxProjects is < 0 or > 1000 || r.MaxSkills is < 0 or > 1000 || r.MaxExperience is < 0 or > 1000) throw new ServiceException(400, "Limits must be between 0 and 1000.");
        if (id == actingUserId && (r.Role != u.Role || !r.IsActive))
            throw new ServiceException(400, "You cannot change your own role or suspend yourself - that could lock everyone out.");
        u.Role = r.Role; u.IsActive = r.IsActive; u.EmailVerified = r.EmailVerified; u.IsPublished = r.IsPublished; u.CanEdit = r.CanEdit; u.CanUploadPhoto = r.CanUploadPhoto;
        u.MaxProjects = r.MaxProjects; u.MaxSkills = r.MaxSkills; u.MaxExperience = r.MaxExperience;
        var note = (r.AdminNote ?? "").Trim();
        u.AdminNote = note.Length > 500 ? note[..500] : note;
        await db.SaveChangesAsync(ct);
    }

    public async Task ResetPasswordAsync(int id, string newPassword, CancellationToken ct)
    {
        PasswordRules.Check(newPassword);
        var u = await db.Users.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new ServiceException(404, "User not found.");
        u.PasswordHash = hasher.Hash(newPassword);
        await db.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(int id, int actingUserId, CancellationToken ct)
    {
        if (id == actingUserId) throw new ServiceException(400, "You cannot delete your own account.");
        var n = await db.Users.Where(x => x.Id == id).ExecuteDeleteAsync(ct);   // FK cascades remove all their content, messages and logs
        if (n == 0) throw new ServiceException(404, "User not found.");
    }
}
