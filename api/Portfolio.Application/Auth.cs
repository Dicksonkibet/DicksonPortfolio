using System.Net.Mail;
using System.Text.RegularExpressions;
using Portfolio.Domain;
namespace Portfolio.Application;

public record LoginRequest(string Email, string Password);
public record RegisterRequest(string Name, string Username, string Email, string Password);
public record UserInfo(int Id, string Email, string Username, string Role);
public record LoginResponse(string Token, DateTime ExpiresAt, UserInfo User);
public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
public record AccountDto(int Id, string Email, string Username, string Role, bool IsPublished, bool CanEdit, bool CanUploadPhoto,
    int MaxProjects, int MaxSkills, int MaxExperience, int Projects, int Skills, int Experience, int Messages);

public interface IPasswordHasher { string Hash(string password); bool Verify(string password, string hash); }
public interface ITokenService { LoginResponse Create(AppUser user); }
public interface IAuthService
{
    Task<LoginResponse?> LoginAsync(LoginRequest r, CancellationToken ct);
    Task<LoginResponse> RegisterAsync(RegisterRequest r, CancellationToken ct);
}
public interface IAccountService
{
    Task<AccountDto> MeAsync(CancellationToken ct);
    Task ChangePasswordAsync(ChangePasswordRequest r, CancellationToken ct);
}

public static class PasswordRules
{
    public static void Check(string? p)
    {
        if (string.IsNullOrEmpty(p) || p.Length < 8) throw new ServiceException(400, "Password must be at least 8 characters.");
        if (p.Length > 128) throw new ServiceException(400, "Password is too long (max 128).");
    }
}

public class AuthService(IRepository<AppUser> users, IRepository<Profile> profiles, IPasswordHasher hasher, ITokenService tokens) : IAuthService
{
    static readonly Regex UsernameRx = new("^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$", RegexOptions.Compiled);
    // Words that would collide with app routes or look official.
    static readonly HashSet<string> Reserved = ["admin", "administrator", "api", "login", "logout", "register", "signup", "signin", "u", "me", "account", "dashboard", "superadmin", "root", "support", "help", "www", "portfolio", "settings", "static", "assets"];

    public async Task<LoginResponse?> LoginAsync(LoginRequest r, CancellationToken ct)
    {
        var email = (r.Email ?? "").Trim().ToLowerInvariant();
        var u = await users.FirstOrDefaultAsync(x => x.Email == email, ct);
        if (u is null || !hasher.Verify(r.Password ?? "", u.PasswordHash)) return null;
        // Only reveal "suspended" to someone who proved they know the password.
        if (!u.IsActive) throw new ServiceException(403, "This account has been suspended. Contact the administrator.");
        u.LastLoginAt = DateTime.UtcNow;
        await users.UpdateAsync(u, ct);
        return tokens.Create(u);
    }

    public async Task<LoginResponse> RegisterAsync(RegisterRequest r, CancellationToken ct)
    {
        var name = (r.Name ?? "").Trim();
        var username = (r.Username ?? "").Trim().ToLowerInvariant();
        var email = (r.Email ?? "").Trim().ToLowerInvariant();
        if (name.Length is 0 or > 100) throw new ServiceException(400, "Name is required (max 100 chars).");
        if (!UsernameRx.IsMatch(username)) throw new ServiceException(400, "Username must be 3-30 characters: lowercase letters, numbers and hyphens, not starting or ending with a hyphen.");
        if (Reserved.Contains(username)) throw new ServiceException(400, "That username is reserved. Please pick another.");
        if (email.Length > 254 || !MailAddress.TryCreate(email, out _)) throw new ServiceException(400, "A valid email is required.");
        PasswordRules.Check(r.Password);

        if (await users.FirstOrDefaultAsync(x => x.Email == email, ct) is not null) throw new ServiceException(409, "An account with that email already exists.");
        if (await users.FirstOrDefaultAsync(x => x.Username == username, ct) is not null) throw new ServiceException(409, "That username is taken.");

        var u = new AppUser { Email = email, Username = username, PasswordHash = hasher.Hash(r.Password!), Role = Roles.User, LastLoginAt = DateTime.UtcNow };
        await users.AddAsync(u, ct);   // unique indexes catch the race where two people register the same name at once
        await profiles.AddAsync(new Profile { OwnerId = u.Id, Name = name, Email = email }, ct);
        return tokens.Create(u);
    }
}

public class AccountService(IRepository<AppUser> users, IRepository<Project> projects, IRepository<Skill> skills, IRepository<Experience> exp,
    IRepository<ContactMessage> msgs, IPasswordHasher hasher, ICurrentUser me) : IAccountService
{
    public async Task<AccountDto> MeAsync(CancellationToken ct)
    {
        var id = me.Id;
        var u = await users.GetByIdAsync(id, ct) ?? throw new ServiceException(401, "Account not found.");
        return new AccountDto(u.Id, u.Email, u.Username, u.Role, u.IsPublished, u.CanEdit, u.CanUploadPhoto, u.MaxProjects, u.MaxSkills, u.MaxExperience,
            await projects.CountAsync(x => x.OwnerId == id, ct), await skills.CountAsync(x => x.OwnerId == id, ct),
            await exp.CountAsync(x => x.OwnerId == id, ct), await msgs.CountAsync(x => x.OwnerId == id, ct));
    }

    public async Task ChangePasswordAsync(ChangePasswordRequest r, CancellationToken ct)
    {
        var u = await users.GetByIdAsync(me.Id, ct) ?? throw new ServiceException(401, "Account not found.");
        if (!hasher.Verify(r.CurrentPassword ?? "", u.PasswordHash)) throw new ServiceException(400, "Current password is incorrect.");
        PasswordRules.Check(r.NewPassword);
        u.PasswordHash = hasher.Hash(r.NewPassword);
        await users.UpdateAsync(u, ct);
    }
}

// ---------- superadmin ----------
public record UserAdminDto(int Id, string Email, string Username, string Role, bool IsActive, bool IsPublished, bool CanEdit, bool CanUploadPhoto,
    int MaxProjects, int MaxSkills, int MaxExperience, string AdminNote, DateTime CreatedAt, DateTime? LastLoginAt,
    int Projects, int Skills, int Experience, int Messages, int Updates);
public record UpdateUserRequest(string Role, bool IsActive, bool IsPublished, bool CanEdit, bool CanUploadPhoto, int MaxProjects, int MaxSkills, int MaxExperience, string? AdminNote);
public record ResetPasswordRequest(string NewPassword);

public interface IUserAdminService
{
    Task<IReadOnlyList<UserAdminDto>> ListAsync(CancellationToken ct);
    Task UpdateAsync(int id, int actingUserId, UpdateUserRequest r, CancellationToken ct);
    Task ResetPasswordAsync(int id, string newPassword, CancellationToken ct);
    Task DeleteAsync(int id, int actingUserId, CancellationToken ct);
}
