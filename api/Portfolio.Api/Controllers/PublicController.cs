using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Portfolio.Application;
namespace Portfolio.Api.Controllers;

/// <summary>Everything a visitor (not signed in) can reach.</summary>
[ApiController, Route("api")]
public class PublicController(IPortfolioService svc, IAuthService auth, ISettingsService settings, IConfiguration cfg) : ControllerBase
{
    /// <summary>Public site info (the support email shown on the login and help pages).</summary>
    [HttpGet("site")] public async Task<SiteSettingsDto> Site(CancellationToken ct) => await settings.GetSiteAsync(ct);

    [HttpGet("portfolio/{username}")]
    public async Task<ActionResult<PortfolioDto>> Get(string username, CancellationToken ct) => await svc.GetAsync(username, ct) is { } p ? p : NotFound(new { error = "Portfolio not found." });

    [HttpPost("portfolio/{username}/contact"), EnableRateLimiting("public")]
    public async Task<IActionResult> Contact(string username, ContactRequest r, CancellationToken ct) { await svc.SendMessageAsync(username, r, ct); return Accepted(); }

    [HttpPost("auth/login"), EnableRateLimiting("public")]
    public async Task<IActionResult> Login(LoginRequest r, CancellationToken ct) => await auth.LoginAsync(r, ct) is { } res ? Ok(res) : Unauthorized(new { error = "Invalid email or password." });

    /// <summary>Set Registration__Open=false to close sign-ups without redeploying code.</summary>
    [HttpPost("auth/register"), EnableRateLimiting("public")]
    public async Task<IActionResult> Register(RegisterRequest r, CancellationToken ct)
    {
        if (!cfg.GetValue("Registration:Open", true)) return StatusCode(403, new { error = "Registration is currently closed." });
        return Ok(await auth.RegisterAsync(r, ct));
    }
}
