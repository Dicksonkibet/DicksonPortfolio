using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Portfolio.Application;
using Portfolio.Domain;
namespace Portfolio.Api.Controllers;

/// <summary>Superadmin only. The role is read from the database on every request, so demoting someone locks them out at once.</summary>
[ApiController, Authorize(Roles = Roles.SuperAdmin), Route("api/superadmin/users")]
public class SuperAdminUsersController(IUserAdminService svc, ICurrentUser me) : ControllerBase
{
    [HttpGet] public async Task<IReadOnlyList<UserAdminDto>> List(CancellationToken ct) => await svc.ListAsync(ct);
    [HttpPut("{id:int}")] public async Task<IActionResult> Update(int id, UpdateUserRequest r, CancellationToken ct) { await svc.UpdateAsync(id, me.Id, r, ct); return NoContent(); }
    [HttpPost("{id:int}/reset-password")] public async Task<IActionResult> ResetPassword(int id, ResetPasswordRequest r, CancellationToken ct) { await svc.ResetPasswordAsync(id, r.NewPassword, ct); return NoContent(); }
    [HttpDelete("{id:int}")] public async Task<IActionResult> Delete(int id, CancellationToken ct) { await svc.DeleteAsync(id, me.Id, ct); return NoContent(); }
}

[ApiController, Authorize(Roles = Roles.SuperAdmin), Route("api/superadmin/settings")]
public class SuperAdminSettingsController(ISettingsService svc, IOptionsService options) : ControllerBase
{
    [HttpGet("options")] public async Task<Dictionary<string, string[]>> GetOptions(CancellationToken ct) => await options.GetAsync(ct);
    [HttpPut("options")] public async Task<IActionResult> SaveOptions(Dictionary<string, string[]> lists, CancellationToken ct) { await options.SaveAsync(lists, ct); return NoContent(); }
    /// <summary>Custom 'Other' values users typed, so you can promote the common ones into the lists.</summary>
    [HttpGet("options/suggestions")] public async Task<Dictionary<string, OptionSuggestion[]>> OptionSuggestions(CancellationToken ct) => await options.SuggestionsAsync(ct);
    [HttpGet("storage")] public async Task<StorageSettingsDto> GetStorage(CancellationToken ct) => await svc.GetStorageAsync(ct);
    [HttpPut("storage")] public async Task<IActionResult> SaveStorage(SaveStorageRequest r, CancellationToken ct) { await svc.SaveStorageAsync(r, ct); return NoContent(); }
    /// <summary>Uploads, downloads and deletes a tiny test file using the SAVED settings.</summary>
    [HttpPost("storage/test")] public async Task<StorageTestResult> TestStorage(CancellationToken ct) => await svc.TestStorageAsync(ct);
    [HttpGet("email")] public async Task<EmailSettingsDto> GetEmail(CancellationToken ct) => await svc.GetEmailAsync(ct);
    [HttpPut("email")] public async Task<IActionResult> SaveEmail(SaveEmailRequest r, CancellationToken ct) { await svc.SaveEmailAsync(r, ct); return NoContent(); }
    /// <summary>Sends a real test message through Brevo using the SAVED settings.</summary>
    [HttpPost("email/test")] public async Task<StorageTestResult> TestEmail(TestEmailRequest r, CancellationToken ct) => await svc.TestEmailAsync(r.ToEmail, ct);
    [HttpGet("site")] public async Task<SiteSettingsDto> GetSite(CancellationToken ct) => await svc.GetSiteAsync(ct);
    [HttpPut("site")] public async Task<IActionResult> SaveSite(SiteSettingsDto r, CancellationToken ct) { await svc.SaveSiteAsync(r, ct); return NoContent(); }
}

[ApiController, Authorize(Roles = Roles.SuperAdmin), Route("api/superadmin/support")]
public class SuperAdminSupportController(ISupportService svc) : ControllerBase
{
    [HttpGet] public async Task<IReadOnlyList<AdminTicketDto>> All(CancellationToken ct) => await svc.AllAsync(ct);
    [HttpPut("{id:int}")] public async Task<IActionResult> Reply(int id, ReplyTicketRequest r, CancellationToken ct) { await svc.ReplyAsync(id, r, ct); return NoContent(); }
}
