using System.Linq.Expressions;
using Microsoft.Extensions.DependencyInjection;
using Portfolio.Domain;
namespace Portfolio.Application;

/// <summary>Thrown by services; the API turns it into { "error": message } with the given HTTP status.</summary>
public class ServiceException(int status, string message, string? code = null) : Exception(message) { public int Status { get; } = status; public string? Code { get; } = code; }

/// <summary>The signed-in user for the current request (set from the validated JWT).</summary>
public interface ICurrentUser { int Id { get; } }

public interface IRepository<T> where T : BaseEntity
{
    Task<IReadOnlyList<T>> ListAsync(Expression<Func<T, bool>>? where, CancellationToken ct = default);
    Task<int> CountAsync(Expression<Func<T, bool>>? where, CancellationToken ct = default);
    Task<T?> FirstOrDefaultAsync(Expression<Func<T, bool>> where, CancellationToken ct = default);
    Task<T?> GetByIdAsync(int id, CancellationToken ct = default);
    Task AddAsync(T e, CancellationToken ct = default);
    Task UpdateAsync(T e, CancellationToken ct = default);
    Task DeleteAsync(T e, CancellationToken ct = default);
}

// ---------- public portfolio ----------
public record ProfileDto(string Name, string Title, string Profession, string Availability, string Summary, string Email, string Phone, string Website,
    string Location, string LinkedIn, string GitHub, string Photo, bool AllowCv);
public record ProjectDto(string Title, string Summary, string Category, string[] Stack, string? LiveUrl, string? RepoUrl);
public record SkillItemDto(string Name, string Level);
public record SkillGroupDto(string Category, SkillItemDto[] Skills);
public record ExperienceDto(string Role, string Company, string EmploymentType, string Location, string Period, string[] Highlights);
public record EducationDto(string Institution, string Qualification, string Period, string[] Details);
public record PortfolioDto(ProfileDto? Profile, IReadOnlyList<ProjectDto> Projects, IReadOnlyList<SkillGroupDto> Skills,
    IReadOnlyList<ExperienceDto> Experience, IReadOnlyList<EducationDto> Education);
public record ContactRequest(string Name, string Email, string Message);

public interface IPortfolioService
{
    /// <summary>Null when the user does not exist, is suspended, or is unpublished.</summary>
    Task<PortfolioDto?> GetAsync(string username, CancellationToken ct);
    /// <summary>The signed-in user's own portfolio, whether or not it is published (includes the private phone number).</summary>
    Task<PortfolioDto> GetOwnAsync(CancellationToken ct);
    Task SendMessageAsync(string username, ContactRequest r, CancellationToken ct);
}

public class PortfolioService(IRepository<AppUser> users, IRepository<Profile> profiles, IRepository<Project> projects, IRepository<Skill> skills,
    IRepository<Experience> exp, IRepository<Education> edu, IRepository<ContactMessage> msgs, ICurrentUser me) : IPortfolioService
{
    static string[] Split(string s, char c) => s.Split(c, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    async Task<AppUser?> FindPublicAsync(string username, CancellationToken ct)
    {
        var name = (username ?? "").Trim().ToLowerInvariant();
        var u = await users.FirstOrDefaultAsync(x => x.Username == name, ct);
        return u is { IsActive: true, IsPublished: true } ? u : null;
    }

    public async Task<PortfolioDto?> GetAsync(string username, CancellationToken ct)
    {
        var u = await FindPublicAsync(username, ct);
        return u is null ? null : await BuildAsync(u.Id, false, ct);
    }

    public Task<PortfolioDto> GetOwnAsync(CancellationToken ct) => BuildAsync(me.Id, true, ct);

    async Task<PortfolioDto> BuildAsync(int id, bool owner, CancellationToken ct)
    {
        var p = (await profiles.ListAsync(x => x.OwnerId == id, ct)).FirstOrDefault();
        return new PortfolioDto(
            p is null ? null : new ProfileDto(p.Name, p.Title, p.Profession, p.Availability, p.Summary, p.Email, owner || p.ShowPhone ? p.Phone : "", p.Website,
                p.Location, p.LinkedIn, p.GitHub, p.Photo, owner || p.AllowCv),
            (await projects.ListAsync(x => x.OwnerId == id, ct)).OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
                .Select(x => new ProjectDto(x.Title, x.Summary, x.Category, Split(x.Stack, ','), x.LiveUrl, x.RepoUrl)).ToList(),
            (await skills.ListAsync(x => x.OwnerId == id, ct)).GroupBy(x => x.Category)
                .Select(g => new SkillGroupDto(g.Key, g.Select(s => new SkillItemDto(s.Name, s.Level)).ToArray())).ToList(),
            (await exp.ListAsync(x => x.OwnerId == id, ct)).OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
                .Select(x => new ExperienceDto(x.Role, x.Company, x.EmploymentType, x.Location, x.Period, Split(x.Highlights, '|'))).ToList(),
            (await edu.ListAsync(x => x.OwnerId == id, ct)).OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
                .Select(x => new EducationDto(x.Institution, x.Qualification, x.Period, Split(x.Details, '|'))).ToList());
    }

    public async Task SendMessageAsync(string username, ContactRequest r, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(r.Name) || r.Name.Length > 100) throw new ServiceException(400, "Name is required (max 100 chars).");
        if (string.IsNullOrWhiteSpace(r.Email) || r.Email.Length > 254 || !System.Net.Mail.MailAddress.TryCreate(r.Email, out _)) throw new ServiceException(400, "A valid email is required.");
        if (string.IsNullOrWhiteSpace(r.Message) || r.Message.Length > 2000) throw new ServiceException(400, "Message is required (max 2000 chars).");
        var u = await FindPublicAsync(username, ct) ?? throw new ServiceException(404, "Portfolio not found.");
        await msgs.AddAsync(new ContactMessage { OwnerId = u.Id, Name = r.Name.Trim(), Email = r.Email.Trim(), Message = r.Message.Trim() }, ct);
    }
}

// ---------- owner-scoped CRUD used by the dashboard ----------
public interface IOwnedCrudService<T> where T : OwnedEntity
{
    Task<IReadOnlyList<T>> ListAsync(CancellationToken ct);
    Task<T?> GetAsync(int id, CancellationToken ct);
    Task<T> CreateAsync(T e, CancellationToken ct);
    Task UpdateAsync(int id, T e, CancellationToken ct);
    Task DeleteAsync(int id, CancellationToken ct);
}

/// <summary>
/// Every operation is scoped to the signed-in user: they can only see and change rows where OwnerId is theirs.
/// Writes also enforce the restrictions the superadmin set (read-only mode, per-type limits, photo uploads)
/// and leave a row in ActivityLog.
/// </summary>
public class OwnedCrudService<T>(IRepository<T> repo, IRepository<AppUser> users, IRepository<ActivityLog> log, ICurrentUser me) : IOwnedCrudService<T> where T : OwnedEntity
{
    // Visitor messages are the owner's inbox: always deletable, never counted as an "update".
    static bool IsContent => typeof(T) != typeof(ContactMessage);

    static int? LimitFor(AppUser u)
    {
        if (typeof(T) == typeof(Project)) return u.MaxProjects;
        if (typeof(T) == typeof(Skill)) return u.MaxSkills;
        if (typeof(T) == typeof(Experience)) return u.MaxExperience;
        if (typeof(T) == typeof(Education)) return 10;
        if (typeof(T) == typeof(Profile)) return 1;
        return null;
    }

    async Task<AppUser> WriterAsync(CancellationToken ct)
    {
        var u = await users.GetByIdAsync(me.Id, ct) ?? throw new ServiceException(401, "Account not found.");
        if (IsContent && !u.CanEdit) throw new ServiceException(403, "Your account is read-only right now. Contact the administrator to make changes.");
        return u;
    }

    Task Audit(string action, int entityId, CancellationToken ct) => !IsContent ? Task.CompletedTask
        : log.AddAsync(new ActivityLog { UserId = me.Id, Action = action, Entity = typeof(T).Name, EntityId = entityId }, ct);

    public async Task<IReadOnlyList<T>> ListAsync(CancellationToken ct) { var uid = me.Id; return await repo.ListAsync(x => x.OwnerId == uid, ct); }

    public async Task<T?> GetAsync(int id, CancellationToken ct)
    {
        var e = await repo.GetByIdAsync(id, ct);
        return e is not null && e.OwnerId == me.Id ? e : null;
    }

    public async Task<T> CreateAsync(T e, CancellationToken ct)
    {
        var u = await WriterAsync(ct); var uid = u.Id;
        if (e is IValidatableEntity v && v.Validate() is { } err) throw new ServiceException(400, err);
        if (LimitFor(u) is { } max && await repo.CountAsync(x => x.OwnerId == uid, ct) >= max)
            throw new ServiceException(403, typeof(T) == typeof(Profile) ? "You already have a profile - edit it instead." : $"You have reached your limit of {max} {typeof(T).Name.ToLowerInvariant()} entries.");
        if (e is Profile cp) cp.Photo = "";   // photos only arrive through the photo endpoint
        e.Id = 0; e.OwnerId = uid; e.CreatedAt = DateTime.UtcNow;
        await repo.AddAsync(e, ct);
        await Audit("create", e.Id, ct);
        return e;
    }

    public async Task UpdateAsync(int id, T e, CancellationToken ct)
    {
        var u = await WriterAsync(ct);
        var old = await repo.GetByIdAsync(id, ct);
        if (old is null || old.OwnerId != u.Id) throw new ServiceException(404, "Not found.");   // same answer for "missing" and "not yours"
        if (e is IValidatableEntity v && v.Validate() is { } err) throw new ServiceException(400, err);
        if (e is Profile np && old is Profile op) np.Photo = op.Photo;   // ignore whatever the client sent for the photo
        e.Id = id; e.OwnerId = old.OwnerId; e.CreatedAt = old.CreatedAt;
        await repo.UpdateAsync(e, ct);
        await Audit("update", id, ct);
    }

    public async Task DeleteAsync(int id, CancellationToken ct)
    {
        await WriterAsync(ct);
        var old = await repo.GetByIdAsync(id, ct);
        if (old is null || old.OwnerId != me.Id) throw new ServiceException(404, "Not found.");
        await repo.DeleteAsync(old, ct);
        await Audit("delete", id, ct);
    }
}

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection s) => s
        .AddScoped<IPortfolioService, PortfolioService>()
        .AddScoped<IAuthService, AuthService>()
        .AddScoped<IAccountService, AccountService>()
        .AddScoped<IPhotoService, PhotoService>()
        .AddScoped<ISupportService, SupportService>()
        .AddScoped(typeof(IOwnedCrudService<>), typeof(OwnedCrudService<>));
}
