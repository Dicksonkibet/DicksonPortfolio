using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Portfolio.Application;
using Portfolio.Domain;
namespace Portfolio.Infrastructure;

public class AppDbContext(DbContextOptions<AppDbContext> o) : DbContext(o)
{
    public DbSet<Profile> Profiles => Set<Profile>(); public DbSet<Project> Projects => Set<Project>();
    public DbSet<Skill> Skills => Set<Skill>(); public DbSet<Experience> Experiences => Set<Experience>(); public DbSet<ContactMessage> ContactMessages => Set<ContactMessage>(); public DbSet<AdminUser> AdminUsers => Set<AdminUser>();
    protected override void OnModelCreating(ModelBuilder m) => m.Entity<AdminUser>().HasIndex(u => u.Email).IsUnique();
}
public class Repository<T>(AppDbContext db) : IRepository<T> where T : BaseEntity
{
    public async Task<IReadOnlyList<T>> ListAsync(CancellationToken ct = default) => await db.Set<T>().AsNoTracking().ToListAsync(ct);
    public async Task AddAsync(T e, CancellationToken ct = default) { db.Set<T>().Add(e); await db.SaveChangesAsync(ct); }
    public async Task<T?> GetByIdAsync(int id, CancellationToken ct = default) => await db.Set<T>().AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
    public async Task UpdateAsync(T e, CancellationToken ct = default) { db.Set<T>().Update(e); await db.SaveChangesAsync(ct); }
    public async Task DeleteAsync(T e, CancellationToken ct = default) { db.Set<T>().Remove(e); await db.SaveChangesAsync(ct); }
}
public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection s, IConfiguration c)
    {
        s.AddDbContext<AppDbContext>(o => o.UseSqlite(c.GetConnectionString("Default") ?? "Data Source=portfolio.db")); // swap for UseSqlServer(...) if preferred
        s.Configure<JwtOptions>(c.GetSection("Jwt"));
        return s.AddScoped(typeof(IRepository<>), typeof(Repository<>)).AddSingleton<IPasswordHasher, PasswordHasher>().AddScoped<ITokenService, TokenService>();
    }
    public static async Task InitialiseDatabaseAsync(this IServiceProvider sp)
    {
        using var scope = sp.CreateScope(); var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.EnsureCreatedAsync();
        // EnsureCreated never alters an existing database, so add the Photo column to older SQLite files.
        // (Fails harmlessly with "duplicate column" when it already exists. For SQL Server use: ALTER TABLE Profiles ADD Photo nvarchar(max) NOT NULL DEFAULT '')
        try { await db.Database.ExecuteSqlRawAsync("ALTER TABLE Profiles ADD COLUMN Photo TEXT NOT NULL DEFAULT ''"); } catch { /* column already exists */ }
        var cfg = scope.ServiceProvider.GetRequiredService<IConfiguration>(); var email = cfg["Admin:Email"]; var pwd = cfg["Admin:Password"];
        if (!string.IsNullOrEmpty(email) && !string.IsNullOrEmpty(pwd) && !await db.AdminUsers.AnyAsync())
        { db.AdminUsers.Add(new AdminUser { Email = email, PasswordHash = scope.ServiceProvider.GetRequiredService<IPasswordHasher>().Hash(pwd) }); await db.SaveChangesAsync(); }
        if (await db.Profiles.AnyAsync()) return;
        db.Profiles.Add(new Profile
        {
            Name = "Dickson Kibet Ngetich",
            Title = "Software Engineer | Full Stack Developer (.NET, React, Angular)",
            Location = "Nairobi, Kenya",
            Email = "ngetichdickson64@gmail.com",
            LinkedIn = "https://linkedin.com/in/dickson-ngetich-b8009531a",
            GitHub = "https://github.com/",
            Summary = "Full Stack Software Engineer with a BSc in Computer Science and hands-on experience building enterprise insurance, financial and government systems with C#, ASP.NET, Entity Framework, SQL Server, React/TypeScript and Angular. I ship features end to end, from database to UI."
        });
        db.Experiences.AddRange(
            new Experience { SortOrder = 1, Role = "Software Engineer", Company = "Expaq Creations Limited", Period = "Jan 2026 – Present", Highlights = "Build enterprise government, insurance and marine systems on ASP.NET MVC/Web API, EF, React/TypeScript and Angular|ORPP / IPPMS: party body position holders, statistics API, membership consent flow, OTP-verified resignation, notification templates|Estimate platform: vehicle booking check-in/out, repair status, reserves and API keys; Word generation with Syncfusion DocIO|Marine back office: migrating legacy MVC to a V2 API + DTO mapping + Zod + reusable React forms (13+ settings modules)|RBAC, audit trails and secure API key hashing to government security standards" },
            new Experience { SortOrder = 2, Role = "Intern", Company = "Expaq Creations Limited", Period = "Nov 2025 – Dec 2025", Highlights = "Supported an insurance management system on ASP.NET Core and Angular|Gained exposure to Git workflows and team code reviews" },
            new Experience { SortOrder = 3, Role = "Industrial Attaché", Company = "Micropoint Systems Limited", Period = "May 2025 – Aug 2025", Highlights = "Developed PowerFinancial software with Angular, ASP.NET Core and SQL Server|Optimised financial modules and backend queries; supported deployments" },
            new Experience { SortOrder = 4, Role = "Industrial Attaché", Company = "Micropoint Systems Limited", Period = "May 2024 – Aug 2024", Highlights = "Assisted in developing and testing PowerFinancial modules; learned SQL Server database design" });
        db.Projects.AddRange(
            new Project { SortOrder = 1, Title = "ORPP Government System", Summary = "Party registration, compliance tracking and regulatory reporting with secure authentication, role-based permissions and full audit logging.", Stack = "ASP.NET MVC,React,SQL Server", LiveUrl = "https://ippms.orpp.or.ke" },
            new Project { SortOrder = 2, Title = "DevKen CBC School Management", Summary = "Multi-tenant platform for Kenya's Competency-Based Curriculum: student records, academics, assessments, finance and library on Clean Architecture.", Stack = "ASP.NET Core 9,EF Core,PostgreSQL,Angular 19,Docker", LiveUrl = "https://e-shule.devken.co.ke/" },
            new Project { SortOrder = 3, Title = "CampusConnect Marketplace", Summary = "Campus marketplace with role-based UI, admin console, landlord document verification, Leaflet maps, Cloudflare Turnstile and idle auto-logout.", Stack = ".NET 8,React,Vite,Tailwind" },
            new Project { SortOrder = 4, Title = "School Finance Management", Summary = "Fees and payments platform with role-based auth, real-time reporting and automated receipt generation.", Stack = "Angular,ASP.NET Core,SQL Server", LiveUrl = "https://devken.co.ke/" });
        string[][] sk = [["Backend", "C#", "ASP.NET Core", "ASP.NET MVC", "Web API", "EF Core", "LINQ", "Clean Architecture", "Autofac"], ["Frontend", "Angular", "React", "TypeScript", "React Hook Form", "Zod", "Bootstrap 5", "i18next"], ["Data", "SQL Server", "PostgreSQL", "MySQL", "Query optimisation"], ["Practices", "Git & GitHub", "Docker", "Agile/Scrum", "RBAC & audit logging", "Syncfusion DocIO"]];
        foreach (var g in sk) foreach (var n in g.Skip(1)) db.Skills.Add(new Skill { Category = g[0], Name = n });
        await db.SaveChangesAsync();
    }
}
