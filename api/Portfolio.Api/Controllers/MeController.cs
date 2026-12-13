using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Portfolio.Application;
using Portfolio.Domain;
namespace Portfolio.Api.Controllers;

/// <summary>The signed-in user's own account and content. Nothing here can reach another user's data.</summary>
[ApiController, Authorize, Route("api/me")]
public class AccountController(IAccountService svc, IPortfolioService portfolio) : ControllerBase
{
    /// <summary>Everything the CV generator needs: the user's own portfolio, published or not.</summary>
    [HttpGet("portfolio")] public async Task<PortfolioDto> Portfolio(CancellationToken ct) => await portfolio.GetOwnAsync(ct);
    [HttpGet] public async Task<AccountDto> Me(CancellationToken ct) => await svc.MeAsync(ct);
    [HttpPost("password")] public async Task<IActionResult> ChangePassword(ChangePasswordRequest r, CancellationToken ct) { await svc.ChangePasswordAsync(r, ct); return NoContent(); }
}

[ApiController, Authorize]
public abstract class OwnedCrudController<T>(IOwnedCrudService<T> svc) : ControllerBase where T : OwnedEntity
{
    [HttpGet] public async Task<IReadOnlyList<T>> List(CancellationToken ct) => await svc.ListAsync(ct);
    [HttpGet("{id:int}")] public async Task<ActionResult<T>> Get(int id, CancellationToken ct) => await svc.GetAsync(id, ct) is { } e ? e : NotFound();
    [HttpPost] public async Task<ActionResult<T>> Create(T e, CancellationToken ct) { var c = await svc.CreateAsync(e, ct); return CreatedAtAction(nameof(Get), new { id = c.Id }, c); }
    [HttpPut("{id:int}")] public async Task<IActionResult> Update(int id, T e, CancellationToken ct) { await svc.UpdateAsync(id, e, ct); return NoContent(); }
    [HttpDelete("{id:int}")] public virtual async Task<IActionResult> Delete(int id, CancellationToken ct) { await svc.DeleteAsync(id, ct); return NoContent(); }
}

[Route("api/me/profile")]
public class ProfileMeController(IOwnedCrudService<Profile> s) : OwnedCrudController<Profile>(s)
{
    // A portfolio always has exactly one profile, so it cannot be deleted - only edited.
    public override Task<IActionResult> Delete(int id, CancellationToken ct) => Task.FromResult<IActionResult>(StatusCode(405, new { error = "Your profile cannot be deleted." }));
}
[Route("api/me/projects")] public class ProjectsMeController(IOwnedCrudService<Project> s) : OwnedCrudController<Project>(s);
[Route("api/me/education")] public class EducationMeController(IOwnedCrudService<Education> s) : OwnedCrudController<Education>(s);
[Route("api/me/skills")] public class SkillsMeController(IOwnedCrudService<Skill> s) : OwnedCrudController<Skill>(s);
[Route("api/me/experience")] public class ExperienceMeController(IOwnedCrudService<Experience> s) : OwnedCrudController<Experience>(s);

[Route("api/me/messages"), ApiController, Authorize]
public class MessagesMeController(IOwnedCrudService<ContactMessage> s) : ControllerBase
{
    [HttpGet] public async Task<IEnumerable<ContactMessage>> List(CancellationToken ct) => (await s.ListAsync(ct)).OrderByDescending(m => m.CreatedAt);
    [HttpDelete("{id:int}")] public async Task<IActionResult> Delete(int id, CancellationToken ct) { await s.DeleteAsync(id, ct); return NoContent(); }
}

/// <summary>Photos are uploaded as a file; only the resulting URL is stored in the database.</summary>
[ApiController, Authorize, Route("api/me/photo")]
public class PhotoController(IPhotoService svc) : ControllerBase
{
    [HttpPost, EnableRateLimiting("public"), RequestSizeLimit(12_000_000)]
    public async Task<PhotoResult> Upload(IFormFile? file, CancellationToken ct)
    {
        if (file is null || file.Length == 0) throw new ServiceException(400, "Choose an image to upload.");
        await using var stream = file.OpenReadStream();
        return await svc.UploadAsync(stream, ct);
    }
    [HttpDelete] public async Task<IActionResult> Remove(CancellationToken ct) { await svc.RemoveAsync(ct); return NoContent(); }
}

/// <summary>Help requests from the signed-in user to the superadmin. Allowed even for read-only accounts.</summary>
[ApiController, Authorize, Route("api/me/support")]
public class SupportMeController(ISupportService svc) : ControllerBase
{
    [HttpGet] public async Task<IReadOnlyList<TicketDto>> Mine(CancellationToken ct) => await svc.MineAsync(ct);
    [HttpPost, EnableRateLimiting("public")] public async Task<TicketDto> Create(NewTicketRequest r, CancellationToken ct) => await svc.CreateAsync(r, ct);
}
