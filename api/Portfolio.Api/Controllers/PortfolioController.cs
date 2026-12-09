using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Portfolio.Application;
using Portfolio.Domain;
namespace Portfolio.Api.Controllers;

[ApiController, Route("api")]
public class PortfolioController(IPortfolioService svc, IAuthService auth) : ControllerBase
{
    [HttpGet("portfolio")] public async Task<PortfolioDto> Get(CancellationToken ct) => await svc.GetAsync(ct);
    [HttpPost("contact"), EnableRateLimiting("public")]
    public async Task<IActionResult> Contact(ContactRequest r, CancellationToken ct)
    { var (ok, err) = await svc.SendMessageAsync(r, ct); return ok ? Accepted() : BadRequest(new { error = err }); }
    [HttpPost("auth/login"), EnableRateLimiting("public")]
    public async Task<IActionResult> Login(LoginRequest r, CancellationToken ct) => await auth.LoginAsync(r, ct) is { } res ? Ok(res) : Unauthorized(new { error = "Invalid credentials." });
}
[ApiController, Authorize]
public abstract class CrudController<T>(ICrudService<T> svc) : ControllerBase where T : BaseEntity
{
    [HttpGet] public async Task<IReadOnlyList<T>> List(CancellationToken ct) => await svc.ListAsync(ct);
    [HttpGet("{id:int}")] public async Task<ActionResult<T>> Get(int id, CancellationToken ct) => await svc.GetAsync(id, ct) is { } e ? e : NotFound();
    [HttpPost] public virtual async Task<ActionResult<T>> Create(T e, CancellationToken ct) { var c = await svc.CreateAsync(e, ct); return CreatedAtAction(nameof(Get), new { id = c.Id }, c); }
    [HttpPut("{id:int}")] public virtual async Task<IActionResult> Update(int id, T e, CancellationToken ct) => await svc.UpdateAsync(id, e, ct) ? NoContent() : NotFound();
    [HttpDelete("{id:int}")] public async Task<IActionResult> Delete(int id, CancellationToken ct) => await svc.DeleteAsync(id, ct) ? NoContent() : NotFound();
}
[Route("api/admin/profile")]
public class ProfileAdminController(ICrudService<Profile> s) : CrudController<Profile>(s)
{
    const int MaxPhotoChars = 2_000_000; // ~1.5 MB of image data; the web app sends a resized ~100 KB JPEG
    static readonly string[] Prefixes = ["data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,"];
    static string? PhotoError(Profile e) =>
        string.IsNullOrEmpty(e.Photo) ? null
        : e.Photo.Length > MaxPhotoChars ? "Photo is too large."
        : !Prefixes.Any(p => e.Photo.StartsWith(p, StringComparison.Ordinal)) ? "Photo must be a JPEG, PNG or WebP image."
        : null;
    public override Task<ActionResult<Profile>> Create(Profile e, CancellationToken ct) =>
        PhotoError(e) is { } err ? Task.FromResult<ActionResult<Profile>>(BadRequest(new { error = err })) : base.Create(e, ct);
    public override Task<IActionResult> Update(int id, Profile e, CancellationToken ct) =>
        PhotoError(e) is { } err ? Task.FromResult<IActionResult>(BadRequest(new { error = err })) : base.Update(id, e, ct);
}
[Route("api/admin/projects")] public class ProjectsAdminController(ICrudService<Project> s) : CrudController<Project>(s);
[Route("api/admin/skills")] public class SkillsAdminController(ICrudService<Skill> s) : CrudController<Skill>(s);
[Route("api/admin/experience")] public class ExperienceAdminController(ICrudService<Experience> s) : CrudController<Experience>(s);
[Route("api/admin/messages"), ApiController, Authorize]
public class MessagesAdminController(ICrudService<ContactMessage> s) : ControllerBase
{
    [HttpGet] public async Task<IEnumerable<ContactMessage>> List(CancellationToken ct) => (await s.ListAsync(ct)).OrderByDescending(m => m.CreatedAt);
    [HttpDelete("{id:int}")] public async Task<IActionResult> Delete(int id, CancellationToken ct) => await s.DeleteAsync(id, ct) ? NoContent() : NotFound();
}
