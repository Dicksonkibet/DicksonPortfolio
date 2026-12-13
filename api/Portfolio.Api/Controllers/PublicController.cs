using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Portfolio.Application;
namespace Portfolio.Api.Controllers;

/// <summary>Everything a visitor (not signed in) can reach.</summary>
[ApiController, Route("api")]
public class PublicController(IPortfolioService svc, IAuthService auth, ISettingsService settings, IOptionsService options, IConfiguration cfg) : ControllerBase
{
    /// <summary>The dropdown lists used by the profile, project, skill and experience forms.</summary>
    [HttpGet("options")] public async Task<Dictionary<string, string[]>> Options(CancellationToken ct) => await options.GetAsync(ct);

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

    /// <summary>The link in the verification email lands on the web app, which posts the token here. Success signs the user in.</summary>
    [HttpPost("auth/verify-email"), EnableRateLimiting("public")]
    public async Task<LoginResponse> VerifyEmail(VerifyEmailRequest r, CancellationToken ct) => await auth.VerifyEmailAsync(r.Token, ct);

    [HttpPost("auth/resend-verification"), EnableRateLimiting("public")]
    public async Task<IActionResult> Resend(EmailRequest r, CancellationToken ct) { await auth.ResendVerificationAsync(r.Email, ct); return Accepted(); }

    /// <summary>Always answers the same way, so it cannot be used to find out who has an account.</summary>
    [HttpPost("auth/forgot-password"), EnableRateLimiting("public")]
    public async Task<IActionResult> Forgot(EmailRequest r, CancellationToken ct) { await auth.ForgotPasswordAsync(r.Email, ct); return Accepted(); }

    [HttpPost("auth/reset-password"), EnableRateLimiting("public")]
    public async Task<IActionResult> Reset(ConfirmResetRequest r, CancellationToken ct) { await auth.ResetPasswordAsync(r.Token, r.NewPassword, ct); return NoContent(); }
}
