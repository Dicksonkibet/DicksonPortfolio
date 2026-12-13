namespace Portfolio.Application;

public static class OptionKeys
{
    public const string Professions = "professions";
    public const string Availability = "availability";
    public const string SkillCategories = "skillCategories";
    public const string SkillLevels = "skillLevels";
    public const string ProjectCategories = "projectCategories";
    public const string EmploymentTypes = "employmentTypes";
}

/// <summary>
/// The dropdown lists users pick from. The superadmin can edit every list in Settings; an empty saved list falls back to these defaults.
/// The forms always add an "Other (describe)" choice themselves, so "Other" is not part of the lists.
/// </summary>
public static class OptionDefaults
{
    public static readonly IReadOnlyDictionary<string, string[]> Lists = new Dictionary<string, string[]>
    {
        [OptionKeys.Professions] = ["Software Engineering", "Web Development", "Mobile Development", "Data & AI", "Cybersecurity", "DevOps & Cloud", "UI/UX Design", "Graphic Design", "Product Management", "Project Management", "Digital Marketing", "Content & Writing", "Sales & Business Development", "Finance & Accounting", "Education & Training", "Engineering (non-software)", "Healthcare", "Legal", "Student / Graduate"],
        [OptionKeys.Availability] = ["Open to full-time roles", "Open to freelance / contract", "Open to internships", "Not looking right now"],
        [OptionKeys.SkillCategories] = ["Backend", "Frontend", "Databases", "Cloud & DevOps", "Mobile", "Data & AI", "Design", "Tools", "Languages", "Soft skills"],
        [OptionKeys.SkillLevels] = ["Beginner", "Intermediate", "Advanced", "Expert"],
        [OptionKeys.ProjectCategories] = ["Web app", "Mobile app", "API / Backend", "Desktop app", "Data / AI", "Design / Branding", "E-commerce", "Open source"],
        [OptionKeys.EmploymentTypes] = ["Full-time", "Part-time", "Contract", "Freelance", "Internship", "Attachment / Industrial placement", "Volunteer"],
    };
}

public record OptionSuggestion(string Value, int Count);

public interface IOptionsService
{
    /// <summary>The effective lists (saved ones, or the defaults where nothing is saved).</summary>
    Task<Dictionary<string, string[]>> GetAsync(CancellationToken ct);
    /// <summary>Replaces the saved lists. An empty list means "use the default".</summary>
    Task SaveAsync(Dictionary<string, string[]> lists, CancellationToken ct);
    /// <summary>Custom ("Other") values users typed, most common first, so the superadmin can promote them into the lists.</summary>
    Task<Dictionary<string, OptionSuggestion[]>> SuggestionsAsync(CancellationToken ct);
}
