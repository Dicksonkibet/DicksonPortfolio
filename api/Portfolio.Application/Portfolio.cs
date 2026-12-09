using Microsoft.Extensions.DependencyInjection;
using Portfolio.Domain;
namespace Portfolio.Application;

public interface IRepository<T> where T : BaseEntity { Task<IReadOnlyList<T>> ListAsync(CancellationToken ct = default); Task AddAsync(T e, CancellationToken ct = default); Task<T?> GetByIdAsync(int id, CancellationToken ct = default); Task UpdateAsync(T e, CancellationToken ct = default); Task DeleteAsync(T e, CancellationToken ct = default); }
public record ProfileDto(string Name, string Title, string Summary, string Email, string Location, string LinkedIn, string GitHub, string Photo);
public record ProjectDto(string Title, string Summary, string[] Stack, string? LiveUrl, string? RepoUrl);
public record SkillGroupDto(string Category, string[] Skills);
public record ExperienceDto(string Role, string Company, string Period, string[] Highlights);
public record PortfolioDto(ProfileDto? Profile, IReadOnlyList<ProjectDto> Projects, IReadOnlyList<SkillGroupDto> Skills, IReadOnlyList<ExperienceDto> Experience);
public record ContactRequest(string Name, string Email, string Message);
public interface IPortfolioService { Task<PortfolioDto> GetAsync(CancellationToken ct); Task<(bool Ok, string? Error)> SendMessageAsync(ContactRequest r, CancellationToken ct); }

public class PortfolioService(IRepository<Profile> profiles, IRepository<Project> projects, IRepository<Skill> skills, IRepository<Experience> exp, IRepository<ContactMessage> msgs) : IPortfolioService
{
    static string[] Split(string s, char c) => s.Split(c, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
    public async Task<PortfolioDto> GetAsync(CancellationToken ct)
    {
        var p = (await profiles.ListAsync(ct)).FirstOrDefault();
        return new PortfolioDto(
            p is null ? null : new ProfileDto(p.Name, p.Title, p.Summary, p.Email, p.Location, p.LinkedIn, p.GitHub, p.Photo),
            (await projects.ListAsync(ct)).OrderBy(x => x.SortOrder).Select(x => new ProjectDto(x.Title, x.Summary, Split(x.Stack, ','), x.LiveUrl, x.RepoUrl)).ToList(),
            (await skills.ListAsync(ct)).GroupBy(x => x.Category).Select(g => new SkillGroupDto(g.Key, g.Select(s => s.Name).ToArray())).ToList(),
            (await exp.ListAsync(ct)).OrderBy(x => x.SortOrder).Select(x => new ExperienceDto(x.Role, x.Company, x.Period, Split(x.Highlights, '|'))).ToList());
    }
    public async Task<(bool, string?)> SendMessageAsync(ContactRequest r, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(r.Name) || r.Name.Length > 100) return (false, "Name is required (max 100 chars).");
        if (!System.Net.Mail.MailAddress.TryCreate(r.Email, out _)) return (false, "A valid email is required.");
        if (string.IsNullOrWhiteSpace(r.Message) || r.Message.Length > 2000) return (false, "Message is required (max 2000 chars).");
        await msgs.AddAsync(new ContactMessage { Name = r.Name.Trim(), Email = r.Email.Trim(), Message = r.Message.Trim() }, ct);
        return (true, null);
    }
}
public static class DependencyInjection { public static IServiceCollection AddApplication(this IServiceCollection s) => s.AddScoped<IPortfolioService, PortfolioService>().AddScoped<IAuthService, AuthService>().AddScoped(typeof(ICrudService<>), typeof(CrudService<>)); }
