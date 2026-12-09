namespace Portfolio.Domain;

public abstract class BaseEntity { public int Id { get; set; } public DateTime CreatedAt { get; set; } = DateTime.UtcNow; }
public class Profile : BaseEntity { public string Name { get; set; } = ""; public string Title { get; set; } = ""; public string Summary { get; set; } = ""; public string Email { get; set; } = ""; public string Location { get; set; } = ""; public string LinkedIn { get; set; } = ""; public string GitHub { get; set; } = ""; public string Photo { get; set; } = ""; }
public class Project : BaseEntity { public string Title { get; set; } = ""; public string Summary { get; set; } = ""; public string Stack { get; set; } = ""; public string? LiveUrl { get; set; } public string? RepoUrl { get; set; } public int SortOrder { get; set; } }
public class Skill : BaseEntity { public string Name { get; set; } = ""; public string Category { get; set; } = ""; }
public class Experience : BaseEntity { public string Role { get; set; } = ""; public string Company { get; set; } = ""; public string Period { get; set; } = ""; public string Highlights { get; set; } = ""; public int SortOrder { get; set; } }
public class AdminUser : BaseEntity { public string Email { get; set; } = ""; public string PasswordHash { get; set; } = ""; }
public class ContactMessage : BaseEntity { public string Name { get; set; } = ""; public string Email { get; set; } = ""; public string Message { get; set; } = ""; }
