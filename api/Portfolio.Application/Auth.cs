using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Portfolio.Domain;
namespace Portfolio.Application;

public record LoginRequest(string Email, string Password);
public record RegisterRequest(string Name, string Username, string Email, string Password);
public record UserInfo(int Id, string Email, string Username, string Role);
public record LoginResponse(string Token, DateTime ExpiresAt, UserInfo User);
/// <summary>RequiresVerification = true: we emailed a link and the user must click it. Otherwise Login holds the signed-in session.</summary>
public record RegisterResult(bool RequiresVerification, LoginResponse? Login);
public record VerifyEmailRequest(string Token);
public record EmailRequest(string Email);
public record ConfirmResetRequest(string Token, string NewPassword);
public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
public record AccountDto(int Id, string Email, string Username, string Role, bool IsPublished, bool CanEdit, bool CanUploadPhoto,
    int MaxProjects, int MaxSkills, int MaxExperience, int Projects, int Skills, int Experience, int Messages);

public interface IPasswordHasher { string Hash(string password); bool Verify(string password, string hash); }
public interface ITokenService { LoginResponse Create(AppUser user); }
public interface IAuthService
{
    Task<LoginResponse?> LoginAsync(LoginRequest r, CancellationToken ct);
    Task<RegisterResult> RegisterAsync(RegisterRequest r, CancellationToken ct);
    Task<LoginResponse> VerifyEmailAsync(string token, CancellationToken ct);
    Task ResendVerificationAsync(string email, CancellationToken ct);
    Task ForgotPasswordAsync(string email, CancellationToken ct);
    Task ResetPasswordAsync(string token, string newPassword, CancellationToken ct);
}

/// <summary>Builds and sends the emails (Brevo). Without an API key and sender it reports "not configured" and the app skips email steps.</summary>
public interface IEmailService
{
    Task<bool> IsConfiguredAsync(CancellationToken ct);
    Task SendVerificationAsync(AppUser user, string rawToken, CancellationToken ct);
    Task SendPasswordResetAsync(AppUser user, string rawToken, CancellationToken ct);
}

public static class TokenUtil
{
    public static string NewToken() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    public static string Hash(string raw) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw))).ToLowerInvariant();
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

public class AuthService(IRepository<AppUser> users, IRepository<Profile> profiles, IRepository<EmailToken> emailTokens, IPasswordHasher hasher, ITokenService jwt, IEmailService email) : IAuthService
{
    static readonly Regex UsernameRx = new("^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$", RegexOptions.Compiled);
    // Words that would collide with app routes or look official.
    static readonly HashSet<string> Reserved = ["admin", "administrator", "api", "login", "logout", "register", "signup", "signin", "u", "me", "account", "dashboard", "superadmin", "root", "support", "help", "www", "portfolio", "settings", "static", "assets", "verify-email", "forgot-password", "reset-password", "uploads"];
    static readonly TimeSpan VerifyLife = TimeSpan.FromHours(48), ResetLife = TimeSpan.FromHours(1), Cooldown = TimeSpan.FromSeconds(60);

    public async Task<LoginResponse?> LoginAsync(LoginRequest r, CancellationToken ct)
    {
        var mail = (r.Email ?? "").Trim().ToLowerInvariant();
        var u = await users.FirstOrDefaultAsync(x => x.Email == mail, ct);
        if (u is null || !hasher.Verify(r.Password ?? "", u.PasswordHash)) return null;
        // Only reveal account state to someone who proved they know the password.
        if (!u.IsActive) throw new ServiceException(403, "This account has been suspended. Contact the administrator.");
        if (!u.EmailVerified) throw new ServiceException(403, "Please confirm your email address first. We sent you a link when you registered.", "email_not_verified");
        u.LastLoginAt = DateTime.UtcNow;
        await users.UpdateAsync(u, ct);
        return jwt.Create(u);
    }

    public async Task<RegisterResult> RegisterAsync(RegisterRequest r, CancellationToken ct)
    {
        var name = (r.Name ?? "").Trim();
        var username = (r.Username ?? "").Trim().ToLowerInvariant();
        var mail = (r.Email ?? "").Trim().ToLowerInvariant();
        if (name.Length is 0 or > 100) throw new ServiceException(400, "Name is required (max 100 chars).");
        if (!UsernameRx.IsMatch(username)) throw new ServiceException(400, "Username must be 3-30 characters: lowercase letters, numbers and hyphens, not starting or ending with a hyphen.");
        if (Reserved.Contains(username)) throw new ServiceException(400, "That username is reserved. Please pick another.");
        if (mail.Length > 254 || !MailAddress.TryCreate(mail, out _)) throw new ServiceException(400, "A valid email is required.");
        PasswordRules.Check(r.Password);

        if (await users.FirstOrDefaultAsync(x => x.Email == mail, ct) is not null) throw new ServiceException(409, "An account with that email already exists.");
        if (await users.FirstOrDefaultAsync(x => x.Username == username, ct) is not null) throw new ServiceException(409, "That username is taken.");

        // Until email sending is set up (Settings > Email) nobody can receive a link, so accounts are active immediately.
        var needsVerification = await email.IsConfiguredAsync(ct);
        var u = new AppUser { Email = mail, Username = username, PasswordHash = hasher.Hash(r.Password!), Role = Roles.User, EmailVerified = !needsVerification, LastLoginAt = needsVerification ? null : DateTime.UtcNow };
        await users.AddAsync(u, ct);   // unique indexes catch the race where two people register the same name at once
        await profiles.AddAsync(new Profile { OwnerId = u.Id, Name = name, Email = mail }, ct);
        if (!needsVerification) return new RegisterResult(false, jwt.Create(u));

        try { await email.SendVerificationAsync(u, await IssueAsync(u.Id, TokenPurpose.Verify, VerifyLife, ct), ct); }
        catch (Exception) { /* the account exists; the "resend" button on the next screen retries and shows any error */ }
        return new RegisterResult(true, null);
    }

    async Task<string> IssueAsync(int userId, string purpose, TimeSpan life, CancellationToken ct)
    {
        var raw = TokenUtil.NewToken();
        await emailTokens.AddAsync(new EmailToken { UserId = userId, Purpose = purpose, TokenHash = TokenUtil.Hash(raw), ExpiresAt = DateTime.UtcNow + life }, ct);
        return raw;
    }

    async Task<(EmailToken Token, AppUser User)> RedeemAsync(string? raw, string purpose, CancellationToken ct)
    {
        var bad = new ServiceException(400, "This link is invalid or has expired. Please request a new one.", "bad_token");
        var h = TokenUtil.Hash((raw ?? "").Trim());
        var t = await emailTokens.FirstOrDefaultAsync(x => x.TokenHash == h && x.Purpose == purpose, ct);
        if (t is null || t.UsedAt is not null || t.ExpiresAt < DateTime.UtcNow) throw bad;
        var u = await users.GetByIdAsync(t.UserId, ct) ?? throw bad;
        if (!u.IsActive) throw new ServiceException(403, "This account has been suspended. Contact the administrator.");
        return (t, u);
    }

    public async Task<LoginResponse> VerifyEmailAsync(string token, CancellationToken ct)
    {
        var (t, u) = await RedeemAsync(token, TokenPurpose.Verify, ct);
        t.UsedAt = DateTime.UtcNow; await emailTokens.UpdateAsync(t, ct);
        u.EmailVerified = true; u.LastLoginAt = DateTime.UtcNow;
        await users.UpdateAsync(u, ct);
        return jwt.Create(u);   // clicking the link signs them straight in
    }

    // The next two never reveal whether an address has an account: same answer either way.
    public async Task ResendVerificationAsync(string mail, CancellationToken ct)
    {
        var m = (mail ?? "").Trim().ToLowerInvariant();
        var u = await users.FirstOrDefaultAsync(x => x.Email == m, ct);
        if (u is null || !u.IsActive || u.EmailVerified || !await email.IsConfiguredAsync(ct)) return;
        if (await TooSoonAsync(u.Id, TokenPurpose.Verify, ct)) return;
        await SendAsync(() => IssueAsync(u.Id, TokenPurpose.Verify, VerifyLife, ct), raw => email.SendVerificationAsync(u, raw, ct));
    }

    public async Task ForgotPasswordAsync(string mail, CancellationToken ct)
    {
        if (!await email.IsConfiguredAsync(ct)) throw new ServiceException(503, "Password reset emails are not set up yet. Please contact support.");
        var m = (mail ?? "").Trim().ToLowerInvariant();
        var u = await users.FirstOrDefaultAsync(x => x.Email == m, ct);
        if (u is null || !u.IsActive || await TooSoonAsync(u.Id, TokenPurpose.Reset, ct)) return;
        await SendAsync(() => IssueAsync(u.Id, TokenPurpose.Reset, ResetLife, ct), raw => email.SendPasswordResetAsync(u, raw, ct));
    }

    public async Task ResetPasswordAsync(string token, string newPassword, CancellationToken ct)
    {
        PasswordRules.Check(newPassword);
        var (t, u) = await RedeemAsync(token, TokenPurpose.Reset, ct);
        u.PasswordHash = hasher.Hash(newPassword);
        u.EmailVerified = true;   // they just proved they control the mailbox
        await users.UpdateAsync(u, ct);
        // burn this link and any other reset links still floating around
        var uid = u.Id; var now = DateTime.UtcNow;
        foreach (var other in await emailTokens.ListAsync(x => x.UserId == uid && x.Purpose == TokenPurpose.Reset && x.UsedAt == null, ct))
        { other.UsedAt = now; await emailTokens.UpdateAsync(other, ct); }
    }

    async Task<bool> TooSoonAsync(int userId, string purpose, CancellationToken ct)
    {
        var since = DateTime.UtcNow - Cooldown;
        return await emailTokens.CountAsync(x => x.UserId == userId && x.Purpose == purpose && x.CreatedAt > since, ct) > 0;
    }

    static async Task SendAsync(Func<Task<string>> issue, Func<string, Task> send)
    {
        try { await send(await issue()); }
        catch (ServiceException) { throw; }
        catch (Exception) { throw new ServiceException(502, "We couldn't send the email right now. Please try again in a few minutes."); }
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
public record UserAdminDto(int Id, string Email, string Username, string Role, bool IsActive, bool EmailVerified, bool IsPublished, bool CanEdit, bool CanUploadPhoto,
    int MaxProjects, int MaxSkills, int MaxExperience, string AdminNote, DateTime CreatedAt, DateTime? LastLoginAt,
    int Projects, int Skills, int Experience, int Messages, int Updates);
public record UpdateUserRequest(string Role, bool IsActive, bool EmailVerified, bool IsPublished, bool CanEdit, bool CanUploadPhoto, int MaxProjects, int MaxSkills, int MaxExperience, string? AdminNote);
public record ResetPasswordRequest(string NewPassword);

public interface IUserAdminService
{
    Task<IReadOnlyList<UserAdminDto>> ListAsync(CancellationToken ct);
    Task UpdateAsync(int id, int actingUserId, UpdateUserRequest r, CancellationToken ct);
    Task ResetPasswordAsync(int id, string newPassword, CancellationToken ct);
    Task DeleteAsync(int id, int actingUserId, CancellationToken ct);
}
