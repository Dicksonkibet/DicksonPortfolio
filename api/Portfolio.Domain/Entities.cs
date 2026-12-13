using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
namespace Portfolio.Domain;

public static class Roles
{
    public const string User = "user";
    public const string SuperAdmin = "superadmin";
    public static bool IsValid(string? r) => r is User or SuperAdmin;
}

/// <summary>Content entities trim/normalise their own fields (null becomes "") and then return an error message, or null when valid.</summary>
public interface IValidatableEntity { string? Validate(); }

public abstract class BaseEntity
{
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Anything a user owns. OwnerId is never read from or written to the client; the server always sets it.</summary>
public abstract class OwnedEntity : BaseEntity
{
    [JsonIgnore] public int OwnerId { get; set; }

    protected static string T(string? s) => s?.Trim() ?? "";
    protected static bool BadUrl(string? u) =>
        !string.IsNullOrWhiteSpace(u) &&
        !(Uri.TryCreate(u.Trim(), UriKind.Absolute, out var x) && (x.Scheme == Uri.UriSchemeHttp || x.Scheme == Uri.UriSchemeHttps));
}

/// <summary>An account. Never serialised directly (it holds the password hash) - use the DTOs.</summary>
public class AppUser : BaseEntity
{
    [MaxLength(254)] public string Email { get; set; } = "";
    [MaxLength(30)] public string Username { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    [MaxLength(20)] public string Role { get; set; } = Roles.User;

    // ---- restrictions the superadmin controls ----
    /// <summary>false = suspended: cannot sign in, existing tokens stop working, public page is hidden.</summary>
    public bool IsActive { get; set; } = true;
    /// <summary>Set when the owner clicks the link we email. Sign-in is blocked until then (only when email sending is configured).</summary>
    public bool EmailVerified { get; set; }
    /// <summary>false = the public portfolio page is hidden (404) but the owner can still sign in and edit.</summary>
    public bool IsPublished { get; set; } = true;
    /// <summary>false = read-only account: can sign in and view, but cannot create/update/delete content.</summary>
    public bool CanEdit { get; set; } = true;
    public bool CanUploadPhoto { get; set; } = true;
    public int MaxProjects { get; set; } = 20;
    public int MaxSkills { get; set; } = 60;
    public int MaxExperience { get; set; } = 15;
    [MaxLength(500)] public string AdminNote { get; set; } = "";
    public DateTime? LastLoginAt { get; set; }
}

public class Profile : OwnedEntity, IValidatableEntity
{
    [MaxLength(100)] public string Name { get; set; } = "";
    [MaxLength(200)] public string Title { get; set; } = "";
    /// <summary>Field of work. Picked from the superadmin's list, or free text when the user chose "Other".</summary>
    [MaxLength(100)] public string Profession { get; set; } = "";
    /// <summary>What kind of work they are open to (superadmin's list, or free text).</summary>
    [MaxLength(100)] public string Availability { get; set; } = "";
    [MaxLength(4000)] public string Summary { get; set; } = "";
    [MaxLength(254)] public string Email { get; set; } = "";
    [MaxLength(40)] public string Phone { get; set; } = "";
    /// <summary>Phone is private unless the owner turns this on.</summary>
    public bool ShowPhone { get; set; }
    /// <summary>Lets visitors download a CV generated from this portfolio.</summary>
    public bool AllowCv { get; set; } = true;
    [MaxLength(300)] public string Website { get; set; } = "";
    [MaxLength(100)] public string Location { get; set; } = "";
    [MaxLength(300)] public string LinkedIn { get; set; } = "";
    [MaxLength(300)] public string GitHub { get; set; } = "";
    /// <summary>Public URL of the photo. Only the photo endpoint writes it (the file lives in the storage the superadmin configured).</summary>
    [MaxLength(600)] public string Photo { get; set; } = "";

    public string? Validate()
    {
        Name = T(Name); Title = T(Title); Profession = T(Profession); Availability = T(Availability); Summary = T(Summary); Email = T(Email); Phone = T(Phone); Website = T(Website); Location = T(Location); LinkedIn = T(LinkedIn); GitHub = T(GitHub);
        if (Name.Length == 0) return "Name is required.";
        if (BadUrl(Website)) return "Website must be a full http(s) link.";
        if (BadUrl(LinkedIn)) return "LinkedIn must be a full http(s) link.";
        if (BadUrl(GitHub)) return "GitHub must be a full http(s) link.";
        return null;
    }
}

public class Project : OwnedEntity, IValidatableEntity
{
    [MaxLength(200)] public string Title { get; set; } = "";
    [MaxLength(4000)] public string Summary { get; set; } = "";
    [MaxLength(100)] public string Category { get; set; } = "";
    [MaxLength(500)] public string Stack { get; set; } = "";
    [MaxLength(500)] public string? LiveUrl { get; set; }
    [MaxLength(500)] public string? RepoUrl { get; set; }
    public int SortOrder { get; set; }

    public string? Validate()
    {
        Title = T(Title); Summary = T(Summary); Category = T(Category); Stack = T(Stack);
        LiveUrl = string.IsNullOrWhiteSpace(LiveUrl) ? null : LiveUrl.Trim(); RepoUrl = string.IsNullOrWhiteSpace(RepoUrl) ? null : RepoUrl.Trim();
        if (Title.Length == 0) return "Title is required.";
        if (BadUrl(LiveUrl)) return "Live URL must be a full http(s) link.";
        if (BadUrl(RepoUrl)) return "Repo URL must be a full http(s) link.";
        return null;
    }
}

public class Skill : OwnedEntity, IValidatableEntity
{
    [MaxLength(100)] public string Name { get; set; } = "";
    [MaxLength(100)] public string Category { get; set; } = "";
    /// <summary>Beginner / Intermediate / Advanced / Expert (superadmin's list) - optional.</summary>
    [MaxLength(30)] public string Level { get; set; } = "";
    public string? Validate() { Name = T(Name); Category = T(Category); Level = T(Level); return Name.Length == 0 || Category.Length == 0 ? "Category and skill name are required." : null; }
}

public class Experience : OwnedEntity, IValidatableEntity
{
    [MaxLength(150)] public string Role { get; set; } = "";
    [MaxLength(150)] public string Company { get; set; } = "";
    [MaxLength(60)] public string EmploymentType { get; set; } = "";
    [MaxLength(100)] public string Location { get; set; } = "";
    [MaxLength(60)] public string Period { get; set; } = "";
    [MaxLength(4000)] public string Highlights { get; set; } = "";
    public int SortOrder { get; set; }
    public string? Validate() { Role = T(Role); Company = T(Company); EmploymentType = T(EmploymentType); Location = T(Location); Period = T(Period); Highlights = T(Highlights); return Role.Length == 0 || Company.Length == 0 ? "Role and company are required." : null; }
}

public class Education : OwnedEntity, IValidatableEntity
{
    [MaxLength(150)] public string Institution { get; set; } = "";
    [MaxLength(150)] public string Qualification { get; set; } = "";   // e.g. "BSc Computer Science"
    [MaxLength(60)] public string Period { get; set; } = "";
    [MaxLength(4000)] public string Details { get; set; } = "";         // bullets separated by |
    public int SortOrder { get; set; }
    public string? Validate() { Institution = T(Institution); Qualification = T(Qualification); Period = T(Period); Details = T(Details); return Institution.Length == 0 || Qualification.Length == 0 ? "Institution and qualification are required." : null; }
}

/// <summary>A message sent through a visitor contact form; OwnerId is the portfolio owner who receives it.</summary>
public class ContactMessage : OwnedEntity
{
    [MaxLength(100)] public string Name { get; set; } = "";
    [MaxLength(254)] public string Email { get; set; } = "";
    [MaxLength(2000)] public string Message { get; set; } = "";
}

/// <summary>One row per successful content change. Gives you a ready-made counter for per-update billing later.</summary>
public class ActivityLog : BaseEntity
{
    public int UserId { get; set; }
    [MaxLength(20)] public string Action { get; set; } = "";   // create | update | delete
    [MaxLength(40)] public string Entity { get; set; } = "";   // Project, Skill, ...
    public int EntityId { get; set; }
}

public static class TicketStatus
{
    public const string Open = "open";
    public const string Resolved = "resolved";
    public static bool IsValid(string? s) => s is Open or Resolved;
}

/// <summary>A help request from a user to the superadmin, with the admin's reply.</summary>
public class SupportTicket : BaseEntity
{
    public int UserId { get; set; }
    [MaxLength(150)] public string Subject { get; set; } = "";
    [MaxLength(2000)] public string Message { get; set; } = "";
    [MaxLength(20)] public string Status { get; set; } = TicketStatus.Open;
    [MaxLength(2000)] public string AdminReply { get; set; } = "";
    public DateTime? RepliedAt { get; set; }
}

/// <summary>Superadmin-editable settings stored as JSON (e.g. "storage", "site").</summary>
public class AppSetting : BaseEntity
{
    [MaxLength(50)] public string Name { get; set; } = "";
    public string Value { get; set; } = "";
}

public static class TokenPurpose { public const string Verify = "verify"; public const string Reset = "reset"; }

/// <summary>A single-use link token (email verification or password reset). Only a SHA-256 hash is stored, never the token itself.</summary>
public class EmailToken : BaseEntity
{
    public int UserId { get; set; }
    [MaxLength(10)] public string Purpose { get; set; } = "";
    [MaxLength(64)] public string TokenHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public DateTime? UsedAt { get; set; }
}
